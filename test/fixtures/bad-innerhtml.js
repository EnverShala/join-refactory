/* global el, x, range, frame */
el.innerHTML = x; // expect-error
el['innerHTML'] = x; // expect-error
el.outerHTML = x; // expect-error
el.insertAdjacentHTML('beforeend', x); // expect-error
const { innerHTML } = el; // expect-error
document.write(x); // expect-error
new DOMParser().parseFromString(x, 'text/html'); // expect-error
range.createContextualFragment(x); // expect-error
el.setHTMLUnsafe(x); // expect-error
frame.srcdoc = x; // expect-error
export { innerHTML };
