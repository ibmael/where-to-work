/* On your own computer the page can also send your CV and follow up on it. Visitors of the public site get the map alone.
   Add ?visitor to the local address to see what they see. */
export const OWNER =
  ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('visitor');
