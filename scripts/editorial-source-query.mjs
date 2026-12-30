// Fix the language of the two official evidence pages rather than allowing arbitrary query data.
export function allowedEditorialQuery(target) {
  if (!target.search) return true;
  const exact = new Set([
    "https://developers.facebook.com/docs/graph-api/changelog/versions?locale=en_US",
    "https://business.facebook.com/business/agencies/agency-program-evolution/?locale=en_GB",
  ]);
  return exact.has(target.href);
}
