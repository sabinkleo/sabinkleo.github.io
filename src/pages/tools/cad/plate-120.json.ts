// Aqui blank vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import { blank, parseDraft } from '../../../draft/sheet.mjs';
export function GET() {
  const plate = { kind:'plate', v:[0,0,120,75,10,15,15], style:'solid', measure:true };
  return Response.json(parseDraft({...blank(), origin:[35,55], items:[plate]}));
}
