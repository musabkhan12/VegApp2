import pyarrow.dataset as ds,pyarrow.fs as fs,pyarrow.compute as pc,pyarrow.parquet as pq,sys,time,os
from concurrent.futures import ThreadPoolExecutor
p=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=p,tls_ca_file_path=os.path.expanduser('~/.ccr/ca-bundle.crt')) if 'tls_ca_file_path' in (fs.S3FileSystem.__init__.__doc__ or '') else fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=p)
R="overturemaps-us-west-2/release/2026-12-16.0"
f=(pc.field('bbox','xmin')<77.42)&(pc.field('bbox','xmax')>77.20)&(pc.field('bbox','ymin')<19.25)&(pc.field('bbox','ymax')>19.05)
def one(a):
    import pyarrow as pa
    th,ty=a;t=time.time()
    files=[i.path for i in S.get_file_info(fs.FileSelector(f"{R}/theme={th}/type={ty}")) if i.path.endswith('.parquet')]
    def q(x):
        for k in range(3):
            try:
                return ds.dataset(x,filesystem=S,format='parquet').to_table(filter=f)
            except Exception as e: err=e
        print('ERR',x[-40:],str(err)[:150],flush=True)
    with ThreadPoolExecutor(24) as ex: ts=[z for z in ex.map(q,files) if z is not None and z.num_rows]
    if ts:
        tb=pa.concat_tables(ts,promote_options='permissive'); pq.write_table(tb,ty+'.parquet'); print(ty,tb.num_rows,len(files),round(time.time()-t),flush=True)
    else: print(ty,0,len(files))
for a in [x.split('/') for x in sys.argv[1:]]:
    try: one(a)
    except Exception as e: print(a,repr(e)[:300],flush=True)
