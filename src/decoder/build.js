// Builds the Keyword Decoder: node build_data.js && node build.js -> out/decoder.html (then inject the pack.py BRIDGE after <head> for g/decoder.html)
const fs=require('fs');const d=fs.readFileSync(__dirname+'/data.json','utf8');
const js=d.replace(/</g,'\\u003c').split('\u2028').join('\\u2028').split('\u2029').join('\\u2029');
const css=fs.readFileSync(__dirname+'/../tools/common.css','utf8');
let h=fs.readFileSync(__dirname+'/decoder.src.html','utf8').replace('/*COMMON*/',()=>css).replace('/*DATA*/null',()=>js);
fs.mkdirSync(__dirname+'/out',{recursive:true});fs.writeFileSync(__dirname+'/out/decoder.html',h);console.log('bytes',h.length);
