'use strict';

const dns = require('node:dns');

const target = 'fzietdsfelgbiuhheezr.supabase.co';
const workingIP = '104.18.38.10';

const originalLookup = dns.lookup;

dns.lookup = function (hostname, options, callback) {
  if (hostname !== target) {
    return originalLookup.call(this, hostname, options, callback);
  }

  if (typeof options === 'function') {
    callback = options;
    options = {};
  }

  if (options && options.all) {
    return callback(null, [{ address: workingIP, family: 4 }]);
  }

  return callback(null, workingIP, 4);
};

const dnsPromises = dns.promises;
const originalPromiseLookup = dnsPromises.lookup.bind(dnsPromises);

dnsPromises.lookup = async function (hostname, options) {
  if (hostname === target) {
    return options && options.all
      ? [{ address: workingIP, family: 4 }]
      : { address: workingIP, family: 4 };
  }

  return originalPromiseLookup(hostname, options);
};

console.log('Temporary CropFit Supabase DNS workaround loaded.');
