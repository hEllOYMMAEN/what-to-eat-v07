import QRCode from './vendor/QRCode/index.js';
export function qrMatrix(text){const qr=new QRCode(-1,1);qr.addData(text);qr.make();return qr.modules;}
