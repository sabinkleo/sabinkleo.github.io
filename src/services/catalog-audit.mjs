const products = [
  {sku:'2401',brand:'',sizes:['S','M',' LARGE '],stock:16},
  {sku:'8832',brand:'Vértice Demo',sizes:['750ML'],stock:null},
  {sku:'5907',brand:'Vértice Demo',sizes:['STANDARD'],stock:12},
];
export const sampleCatalog = () => products.map(row => ({...row,sizes:[...row.sizes]}));
export function inspectCatalog(catalog) {
  return catalog.map(({sku,brand,sizes,stock})=>{
    // issues começa sem itens. Procure um push para descobrir como a lista cresce.
    const issues=[];
    if (typeof brand !== 'string' || !brand.trim()) issues.push('brand');
    if (!Array.isArray(sizes) || !sizes.length || sizes.some(size=>typeof size!=='string'||!/^[A-Z0-9]+$/.test(size)||size==='LARGE')) issues.push('size');
    if (!Number.isSafeInteger(stock) || stock<0) issues.push('stock');
    return {sku,issues};
  });
}
export const repairedCatalog = () => sampleCatalog().map(row => row.sku==='2401'
  ? {...row,brand:'Vértice Demo',sizes:['S','M','L']}
  : row.sku==='8832' ? {...row,stock:0} : row);
