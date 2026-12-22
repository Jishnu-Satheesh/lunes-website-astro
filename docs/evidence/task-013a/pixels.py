import json,pathlib
from PIL import Image,ImageChops,ImageStat
root=pathlib.Path('docs/evidence/task-013a');out={'footer':[],'seams':[],'geometry':[]}
base=json.loads((root/'baseline-captures.json').read_text())['out'];final=json.loads((root/'final-captures.json').read_text())['out']
for w in [1440,390]:
 for theme in ['light','dark']:
  a=Image.open(root/f'baseline-footer-isolated-{w}-{theme}.png').convert('RGB');b=Image.open(root/f'final-footer-isolated-{w}-{theme}.png').convert('RGB');assert a.size==b.size
  diff=ImageChops.difference(a,b);stats=ImageStat.Stat(diff);hist=diff.convert('L').histogram();out['footer'].append({'w':w,'theme':theme,'dimensions':a.size,'identical':not diff.getbbox(),'meanAbsRGB':stats.mean,'maxRGB':[x[1]for x in diff.getextrema()],'differingPixelFraction':1-hist[0]/(a.width*a.height),'note':'Matched local footer origins, same loaded fonts/theme/initial persisted pause. Fractional document translation may alter raster rounding.'})
  ba=next(x for x in base if x['w']==w and x['theme']==theme and x['target']=='#footer');fi=next(x for x in final if x['w']==w and x['theme']==theme and x['target']=='#footer')
  out['geometry'].append({'w':w,'theme':theme,'footerDimensionsMatch':ba['footer']['height']==fi['footer']['height']and ba['footer']['width']==fi['footer']['width'],'heroGeometryMatch':all(all(ba[k][key]==fi[k][key]for key in ['x','width','height','top','bottom'])for k in ['hero','copy','preview','mascot']),'heroCopyLinksMatch':all(ba[k]==fi[k]for k in ['heroText','links'])})
for r in json.loads((root/'seam-geometry.json').read_text()):
 image=Image.open(r['image']).convert('RGB');target=(29,29,30)if r['theme']=='dark'else(245,242,238)
 # Clip starts four CSS pixels before exact panel bottom: row3 is final material row; row5 is canvas.
 samples=[{'x':x,'lastMaterial':image.getpixel((x,3)),'canvas':image.getpixel((x,5)),'delta':[abs(a-b)for a,b in zip(image.getpixel((x,3)),target)]}for x in [r['w']//4,r['w']//2,3*r['w']//4]]
 maximum=max(max(s['delta'])for s in samples);out['seams'].append({**r,'samples':samples,'maxDelta':maximum,'pass':maximum<=2 and abs(r['gap'])<=1})
assert all(x['footerDimensionsMatch']and x['heroGeometryMatch']and x['heroCopyLinksMatch']for x in out['geometry'])
assert all(x['pass']for x in out['seams'])
(root/'seam-pixels-footer-comparison.json').write_text(json.dumps(out,indent=2));print('PASS seam profiles',len(out['seams']),'max delta',max(x['maxDelta']for x in out['seams']));print('footer comparisons',out['footer'])
