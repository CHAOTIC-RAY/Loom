// An app action, not a medical topic or a field from a user's record.
export const logDateTopic='log-date';
export function cleanLogDateQuestion(value){
 if(typeof value!=='string'||value.length>120)return null;
 const question=value.trim();
 return /^(?:Would you like to|Would you prefer to|Do you want to|Are you ready to) (?:choose|pick|select|confirm) (?:a|the) (?:day|date) (?:for|to review) (?:the|your|this) (?:log|entry|record)\?$/iu.test(question)?question:null;
}
export const logDatePrompt='Write one optional interface question for choosing the date of an entry before it is saved. You have no event details, dates or user data. Use this shape: Would you like to choose a date for the entry? You can vary choose, date, and entry (pick, day, log). Output only the question. Do not give advice, infer facts, or say any entry is saved.';
