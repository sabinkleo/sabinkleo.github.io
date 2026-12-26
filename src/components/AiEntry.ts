// Aqui mountEntry vem de outro módulo. Procure onde esse nome aparece de novo para ver seu papel.
import {mountEntry} from '../../assets/ai-client.mjs';
export default Object.assign((root:HTMLElement)=>mountEntry(root.querySelector('[data-ai-entry]')), {nativeDiagnostic:true});
