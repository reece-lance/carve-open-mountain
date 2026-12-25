/* for phones that have not been updated for a while */
if (!Promise.withResolvers) Promise.withResolvers = function () { let resolve, reject; const promise = new this((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
import * as THREE from 'three';
window.THREE = THREE;
