import pathlib,json,hashlib,re,gzip,posixpath
root=pathlib.Path('.');e=root/'docs/evidence/task-013a';base=json.loads((e/'baseline-hashes.json').read_text());allow=json.loads((e/'allowlist.json').read_text())['production']
changed=[p for p,h in base.items()if not pathlib.Path(p).exists()or hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()!=h]
added=[str(p)for top in ['src','public']for p in pathlib.Path(top).rglob('*')if p.is_file()and str(p)not in base]
unexpected=[p for p in changed+added if p not in allow]
protected={p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()==h for p,h in base.items()if p not in allow}
refs={p:h for p,h in base.items()if p.startswith('references/')}
source={'baselineHead':(e/'baseline-head.txt').read_text().strip(),'changedFromDirtyBaseline':changed,'addedProduction':added,'unexpected':unexpected,'protectedCount':len(protected),'protected':protected,'references':refs,'allProtectedMatch':all(protected.values()),'packagesUnchanged':all(protected[p]for p in ['package.json','pnpm-lock.yaml'])}
(e/'source-integrity.json').write_text(json.dumps(source,indent=2));assert not unexpected and all(protected.values())
dist=root/'dist';files={str(p.relative_to(dist)):p.read_bytes()for p in dist.rglob('*')if p.is_file()};assets=[{'path':p,'raw':len(b),'gzipEstimate':len(gzip.compress(b))}for p,b in files.items()];(e/'final-assets.json').write_text(json.dumps(assets,indent=2))
entries={};graphs={}
for route in ['index.html','pricing/index.html']:
 html=files[route].decode();entries[route]=[s.lstrip('/')for s in re.findall(r'<script[^>]+src="([^"]+\.js)"',html)];queue=entries[route][:];seen=set()
 while queue:
  p=queue.pop()
  if p in seen:continue
  seen.add(p);s=files.get(p,b'').decode(errors='replace')
  for ref in re.findall(r'[\"\'](\./[^\"\']+\.js)[\"\']',s):queue.append(posixpath.normpath(posixpath.join(posixpath.dirname(p),ref)))
 graphs[route]=sorted(seen)
newChunks=[p for p,b in files.items()if p.endswith('.js')and b'#746B65'in b]
obsolete={p:[token for token in ['uniform vec2 u_resolution,u_size,u_pointer','float molten(vec2 p,float t)','copper-eclipse-grain','eclipse-breathe','--pointer-opacity']if token.encode()in b]for p,b in files.items()if p.endswith(('.js','.css','.html'))}
obsolete={p:v for p,v in obsolete.items()if v}
leaks=[p for p in files if any(x in p for x in ['references/','docs/','task-013a','founder-preset'])]
htmlChecks={p:{'privateNoindex':'noindex'in files[p].decode(),'noPublicDebug':not re.search(r'id="(?:speed|response|density|pitch|settings)"',files[p].decode()),'noDataUriMascot':'data:image'not in files[p].decode()}for p in entries}
result={'entrypoints':entries,'graphs':graphs,'fieldChunks':newChunks,'fieldOnlyHomepage':bool(newChunks)and all(p in graphs['index.html']and p not in graphs['pricing/index.html']for p in newChunks),'obsolete':obsolete,'leaks':leaks,'htmlChecks':htmlChecks,'note':'Static + quoted lazy JS imports traversed recursively; original mascot/Three runtime remains on existing routes. Gzip sizes are estimates, actual transfer sizes recorded separately from Resource Timing.'}
(e/'built-graph-audit.json').write_text(json.dumps(result,indent=2));assert result['fieldOnlyHomepage']and not obsolete and not leaks and all(v['privateNoindex']and v['noPublicDebug']and v['noDataUriMascot']for v in htmlChecks.values())
print('PASS',len(protected),'protected hashes; production paths',changed+added,'field chunks',newChunks,'homepage-only')
