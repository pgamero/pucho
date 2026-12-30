// Shared by validation and the catalog without depending on runtime/editor code.
export const DOCUMENT_TYPES=['note','envelope','newspaper'];
export const FIELDS_BY_TYPE={note:['name','title','body','signature','date'],envelope:['name','sender','recipient','address','annotation','postmark'],newspaper:['name','publication','date','edition','section','headline','deck','body','byline']};
export const DOCUMENT_LIMITS={name:160,title:160,body:8000,signature:160,date:80,sender:160,recipient:240,address:500,annotation:1000,postmark:160,publication:160,edition:80,section:160,headline:240,deck:1000,byline:160};
export const OPTIONAL_DOCUMENT_FIELDS=['title','signature','date','sender','address','annotation','postmark','edition','section','deck','byline'];
export const documentFields=row=>FIELDS_BY_TYPE[typeof row==='string'?row:row?.type]||FIELDS_BY_TYPE.note;
export const documentTextLimit=id=>DOCUMENT_LIMITS[id?.split('.').at(-1)]||160;
