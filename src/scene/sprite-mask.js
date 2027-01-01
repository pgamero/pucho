export function paintSpriteMask(context, object, width = 288, height = 166, overrideFrame = null) {
  const frame = overrideFrame || object.frame;
  if (!frame?.source?.image) return;
  const m = object.getWorldTransformMatrix();
  context.save();
  context.setTransform(m.a * width / 1152, m.b * height / 662, m.c * width / 1152, m.d * height / 662, (m.tx ?? m.e) * width / 1152, (m.ty ?? m.f) * height / 662);
  context.globalAlpha = object.alpha;
  if (object.flipX) context.scale(-1, 1);
  context.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, -object.displayOriginX, -object.displayOriginY, frame.cutWidth, frame.cutHeight);
  context.restore();
}
const sourceIds=new WeakMap();let nextSourceId=1;
export function maskSourceId(image){if(!image)return 0;if(!sourceIds.has(image))sourceIds.set(image,nextSourceId++);return sourceIds.get(image);}
export function spriteMaskStamp(object){const frame=object.frame,m=object.getWorldTransformMatrix();return [maskSourceId(frame?.source?.image),frame?.name,frame?.cutX,frame?.cutY,frame?.cutWidth,frame?.cutHeight,m.a,m.b,m.c,m.d,m.tx??m.e,m.ty??m.f,object.displayOriginX,object.displayOriginY,object.flipX,object.alpha,object.depth].join(',');}
