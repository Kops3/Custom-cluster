'use strict';
// Center-screen RHMI images only. No vehicle signals, background loop or renderer client.
const MODES=['comfort','eco','sport','plus'];
class Gallery {
 constructor(ui,db,log){this.ui=ui;this.log=log;this.mode='comfort';this.images={};this.pending=false;this.busy=false;for(const m of MODES){const rec=db.json(m+'.json');if(typeof rec.png!=='string')throw Error('missing theme '+m);const b=Buffer.from(rec.png,'base64');if(b.length<32||b.length>1024*1024||b.readUInt32BE(0)!==0x89504e47||b.readUInt32BE(16)!==1600||b.readUInt32BE(20)!==520)throw Error('invalid theme '+m);this.images[m]=b;}}
 select(m){if(MODES.indexOf(m)===-1||!this.ui.isVisible('MAIN'))return Promise.resolve();this.mode=m;return this.ui.open('ART');}
 async show(){if(!this.ui.isVisible('ART'))return;this.pending=true;if(this.busy)return;this.busy=true;try{while(this.pending&&this.ui.isVisible('ART')){this.pending=false;await this.ui.image('ART_GFX',this.images[this.mode]);}}catch(e){this.log.warn('gallery image: '+e.message);}finally{this.pending=false;this.busy=false;}}
}
module.exports={Gallery};
