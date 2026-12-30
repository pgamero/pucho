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
