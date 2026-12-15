import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { transformPrimitive, weld, simplify, simplifyPrimitive, dedup, prune, quantize, reorder, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [,, input, output] = process.argv;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
const scene = root.listScenes()[0];
const ORIGIN = [-0.1835, 0, 0.8454];
const DROP = new Set([33, 34]);
const slug = s => s.split('(')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const nodes = root.listNodes();
const meshNodes = [];
nodes.forEach((n, i) => {
  if (n.getCamera()) return;
  if (!n.getMesh()) return;
  if (DROP.has(i)) return;
  const parentName = n.getParentNode()?.getName() ?? '';
  meshNodes.push({ n, i, group: parentName, wm: n.getWorldMatrix() });
});

const newRoot = doc.createNode('fraga');
scene.addChild(newRoot);
for (const { n, i, group, wm } of meshNodes) {
  const mesh = n.getMesh();
  const m = wm.slice();
  m[12] -= ORIGIN[0]; m[13] -= ORIGIN[1]; m[14] -= ORIGIN[2];
  for (const p of mesh.listPrimitives()) {
    transformPrimitive(p, m);
    p.setAttribute('TEXCOORD_0', null);
    const mat = p.getMaterial();
    if (mat) { mat.setNormalTexture(null); mat.setBaseColorTexture(null); mat.setMetallicRoughnessTexture(null); }
  }
  const out = doc.createNode(`n${String(i).padStart(3, '0')}_${slug(n.getName())}`).setMesh(mesh).setExtras({ oid: i, group, src: n.getName().split('(')[0] });
  newRoot.addChild(out);
}
for (const n of nodes) n.dispose();
for (const c of root.listCameras()) c.dispose();
for (const t of root.listTextures()) t.dispose();
for (const mat of root.listMaterials()) mat.setExtension('KHR_materials_transmission', null);

await doc.transform(
  dedup(),
  prune({ keepExtras: true }),
  weld(),
  ...((process.env.NOSIMP || process.argv.includes('--hq'))?[]:[simplify({ simplifier: MeshoptSimplifier, ratio: 0.0, error: 0.00035, lockBorder: true })]),
  (d) => { if (!(process.env.NOSIMP || process.argv.includes('--hq'))) return; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (p.getAttribute('POSITION').getCount() > 12000) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0, error: 0.0006, lockBorder: true }); },
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 16, quantizeNormal: 10 }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
let v = 0, t = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { v += p.getAttribute('POSITION').getCount(); t += p.getIndices().getCount() / 3; }
console.log('verts', v, 'tris', t, 'bounds', JSON.stringify(getBounds(scene)));
await io.write(output, doc);
