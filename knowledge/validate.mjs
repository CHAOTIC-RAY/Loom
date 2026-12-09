export const TOPICS = ['cycles', 'mood', 'pill', 'pcos', 'libido', 'symptoms'];
const PUBLIC_STATUS = ['educational-unreviewed', 'reviewed'];
const SOURCE_HOSTS = ['www.nhs.uk', 'www.acog.org', 'www.cdc.gov', 'www.who.int', 'medlineplus.gov'];
function isSource(urlString) {
  try {
    const url = new URL(urlString);
    return url.protocol === 'https:' && SOURCE_HOSTS.includes(url.hostname)
      && !url.username && !url.password && !url.port && !url.search && !url.hash;
  } catch {
    return false;
  }
}

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
    && !/[<>\u0000-\u001f\u007f]/u.test(value);
}

export function validGuide(item) {
  return typeof item?.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) && item.id.length <= 64
    && TOPICS.includes(item.topic) && PUBLIC_STATUS.includes(item.status)
    && validText(item.title, 140) && validText(item.summary, 300) && validText(item.body, 4000)
    && validText(item.sourceTitle, 180) && validText(item.sourceUrl, 300) && isSource(item.sourceUrl)
    && typeof item.verifiedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.verifiedOn)
    && Number.isFinite(Date.parse(item.verifiedOn))
    && new Date(item.verifiedOn).toISOString().slice(0, 10) === item.verifiedOn
    && Number.isSafeInteger(item.revision) && item.revision > 0;
}
