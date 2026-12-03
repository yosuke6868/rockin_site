import { DurableObject } from 'cloudflare:workers';
import { readCutiePosts } from './cutie-posts.mjs';
const GROUPS = ['members', 'songs'];
const empty = () => ({members:Array(8).fill(0),songs:Array(8).fill(0)});
export class CutieVotes extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS totals (kind TEXT NOT NULL, item INTEGER NOT NULL, votes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(kind,item))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS receipts (client TEXT PRIMARY KEY, seq INTEGER NOT NULL)');
  }
  ack(client) { return client ? (this.sql.exec('SELECT seq FROM receipts WHERE client=?',client).toArray()[0]?.seq||0) : 0; }
  snapshot(client) {
    const counts=empty();let revision=0;
    for(const row of this.sql.exec('SELECT kind,item,votes FROM totals')) {counts[row.kind][row.item]=row.votes;revision+=row.votes;}
    return {type:'snapshot',counts,revision,ack:this.ack(client)};
  }
  async fetch(request) {
    if (new URL(request.url).pathname === '/api/cutie-posts') {
      if (!this.pendingFeed) {
        this.pendingFeed = readCutiePosts(this.ctx.storage, this.env.CUTIE_X_BEARER_TOKEN)
          .finally(() => { this.pendingFeed = null; });
      }
      return Response.json(await this.pendingFeed, {headers: {'Cache-Control': 'public, max-age=120'}});
    }
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return Response.json(this.snapshot(null),{headers:{'Cache-Control':'no-store'}});
    const [client,server]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,message) {
    try {
      if(typeof message!=='string'||message.length>4096)throw Error('Invalid message');
      const packet=JSON.parse(message);
      if(packet.type==='hello') {
        if(typeof packet.client!=='string'||!/^[-a-zA-Z0-9]{16,80}$/.test(packet.client))throw Error('Invalid client');
        if(ws.deserializeAttachment()?.client)throw Error('Already initialized');
        ws.serializeAttachment({client:packet.client});ws.send(JSON.stringify(this.snapshot(packet.client)));return;
      }
      const client=ws.deserializeAttachment()?.client;
      if(!client||packet.type!=='vote'||!Number.isSafeInteger(packet.seq)||packet.seq<1)throw Error('Invalid vote');
      let amount=0;
      for(const kind of GROUPS) {
        const values=packet.counts?.[kind];
        if(!Array.isArray(values)||values.length!==8||!values.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100))throw Error('Invalid counts');
        amount+=values.reduce((a,b)=>a+b,0);
      }
      if(amount<1||amount>100)throw Error('Invalid batch');
      let changed=false;
      this.ctx.storage.transactionSync(()=>{
        const previous=this.ack(client);
        if(packet.seq<=previous)return; // Retry of a committed batch: acknowledge, never count twice.
        if(packet.seq!==previous+1)throw Error('Sequence gap');
        const current=this.snapshot(null);
        if(!Number.isSafeInteger(current.revision+amount))throw Error('Counter capacity');
        for(const kind of GROUPS)packet.counts[kind].forEach((n,item)=>{
          if(n)this.sql.exec('INSERT INTO totals(kind,item,votes) VALUES(?,?,?) ON CONFLICT(kind,item) DO UPDATE SET votes=votes+excluded.votes',kind,item,n);
        });
        this.sql.exec('INSERT INTO receipts(client,seq) VALUES(?,?) ON CONFLICT(client) DO UPDATE SET seq=excluded.seq',client,packet.seq);
        changed=true;
      });
      // Output gates hold outgoing messages until the SQLite writes are durable.
      for(const peer of changed?this.ctx.getWebSockets():[ws]) {
        const id=peer.deserializeAttachment()?.client;if(!id)continue;
        try{peer.send(JSON.stringify(this.snapshot(id)))}catch{try{peer.close(1011,'Reconnect')}catch{}}
      }
    } catch {
      try{ws.send(JSON.stringify({type:'error',message:'投票を確認できませんでした。再接続して確認します。'}));ws.close(1011,'Reconnect')}catch{}
    }
  }
  webSocketClose(ws,code,reason) {if(code>=1000&&code<5000&&![1004,1005,1006,1015].includes(code))ws.close(code,reason);else ws.close();}
  webSocketError(ws) {try{ws.close(1011,'Reconnect')}catch{}}
}
