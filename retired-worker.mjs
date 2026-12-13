import { DurableObject } from 'cloudflare:workers';
import { closedResponse } from './mentor-desk-closed.mjs';

// Preserve the existing namespaces and backing data without serving their APIs.
class RetiredObject extends DurableObject {
  fetch() {
    return new Response(null, {status: 410, headers: {'Cache-Control': 'no-store'}});
  }
}
export class Aquarium extends RetiredObject {}
export class ShibuyaNpcBudget extends RetiredObject {}
export class CutieVotes extends RetiredObject {
  webSocketMessage(socket) {
    socket.close(1001, 'Mentor Desk is closed');
  }
}
export default { fetch: closedResponse };
