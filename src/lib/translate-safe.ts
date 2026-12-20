/**
 * Chrome's page translation replaces the text nodes React still points to; React's next change there then throws and the
 * whole page is lost. These two guards let such a change pass. Runs in <head>, before React. Static string, no user input.
 */
export const translateSafeScript = `(function(p){var r=p.removeChild,i=p.insertBefore;
p.removeChild=function(c){return c&&c.parentNode!==this?c:r.call(this,c)};
p.insertBefore=function(n,b){return i.call(this,n,b&&b.parentNode!==this?null:b)}})(Node.prototype)`;
