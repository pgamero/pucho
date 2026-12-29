import {iconFromFrame} from '../game/item-icons.js';

export function registerAnimations() {
    this.anims.create({
      key: 'idle',
      frames: [{key:'pucho',frame:0}],
      frameRate: 3,
      repeat: -1
    });
    this.anims.create({key:'smoke_puff',frames:this.anims.generateFrameNumbers('pucho',{start:0,end:3}),frameRate:4,repeat:0});
    this.anims.create({key:'discard_cigarette',frames:[0,30,31,30,0].map(frame=>({key:'pucho',frame})),frameRate:6,repeat:0});
    this.anims.create({
      key: 'walk',
      frames: this.anims.generateFrameNumbers('pucho', { start: 6, end: 11 }),
      frameRate: 8,
      repeat: -1
    });
    this.anims.create({
      key: 'walk_down',
      frames: this.anims.generateFrameNumbers('pucho', { start: 12, end: 15 }),
      frameRate: 7,
      repeat: -1
    });
    this.anims.create({
      key: 'walk_up',
      frames: this.anims.generateFrameNumbers('pucho', { start: 18, end: 21 }),
      frameRate: 7,
      repeat: -1
    });
    this.anims.create({
      key: 'talk',
      frames: this.anims.generateFrameNumbers('pucho', { start: 24, end: 26 }),
      frameRate: 6,
      repeat: -1
    });
    this.anims.create({
      key: 'reach_mid',
      frames: this.anims.generateFrameNumbers('pucho', { start: 30, end: 33 }),
      frameRate: 7,
      repeat: 0
    });
    this.anims.create({
      key: 'crouch_pickup',
      frames: this.anims.generateFrameNumbers('pucho', { start: 36, end: 39 }),
      frameRate: 7,
      repeat: 0
    });
    this.anims.create({
      key: 'light_smoke',
      frames: this.anims.generateFrameNumbers('pucho', { start: 42, end: 45 }),
      frameRate: 5,
      repeat: 0
    });
  }


export function createKeyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 56;
    canvas.height = 28;
    const ctx = canvas.getContext('2d');

    const frame=this.textures.exists('prop-brass_key')?this.textures.get('prop-brass_key').get(0):this.textures.get('brass-key-fallback').get('__BASE');
    const ratio=Math.min(52/frame.cutWidth,24/frame.cutHeight),w=Math.round(frame.cutWidth*ratio),h=Math.round(frame.cutHeight*ratio);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(frame.source.image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,Math.floor((56-w)/2),Math.floor((28-h)/2),w,h);

    this.textures.addCanvas('llave_icon', canvas);
    return iconFromFrame(frame).src;
  }
