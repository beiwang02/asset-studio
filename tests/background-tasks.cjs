const fs=require('node:fs'),vm=require('node:vm'),assert=require('assert').strict,path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'console.js'),'utf8'),github=fs.readFileSync(path.join(root,'github.js'),'utf8');
new vm.Script(source);new vm.Script(github);
function setup(){let notices=[],closed=0,refreshes=0;const client={},auth={id:1};const c={S:{auth,connected:true,loading:false,activity:[]},pendingSubmission:false,modalOriginClientC:client,currentClient:()=>client,notify:(m,t)=>notices.push([m,t]),closeC:()=>closed++,taskStatusC(){},refreshFlight:null,refreshRepo:async()=>refreshes++,scheduleRepositorySyncC(){},window:{addEventListener(){}},$c:()=>null,document:{createElement:()=>({setAttribute(){}})},console};vm.createContext(c);let code=source.slice(source.indexOf('// Writes are serial; the interface remains available while GitHub commits run.'),source.indexOf('let pendingSubmission = false;'));code=code.replace(/function taskStatusC\(\)\{\}/,'');vm.runInContext(code,c);return{c,notices,get closed(){return closed},get refreshes(){return refreshes}};}
const flush=()=>new Promise(r=>setTimeout(r,0));
(async()=>{
 const t=setup(),order=[];let finish;const gate=new Promise(r=>finish=r);
 t.c.enqueueRepositoryTaskC('上传',async client=>{assert.equal(client,t.c.currentClient());order.push('a-start');await gate;order.push('a-end');return '图片“示例”已上传'},'a');
 assert.equal(t.closed,1);assert(t.c.repositoryTasksPendingC());
 t.c.enqueueRepositoryTaskC('删除',async()=>{order.push('b');return {changed:true}},'b');
 t.c.enqueueRepositoryTaskC('重复删除',async()=>{throw Error('must not run')},'b');
 assert.equal(t.closed,2);assert.deepEqual(order,['a-start']);finish();await flush();await flush();assert.deepEqual(order,['a-start','a-end','b']);assert(!t.c.repositoryTasksPendingC());assert.equal(t.refreshes,2);assert(t.notices.some(([m])=>m==='删除完成'));assert(!t.notices.some(([m])=>m==='[object Object]'));assert(!t.notices.some(([m])=>m.includes('已加入后台队列')));
 const failed=setup();let release;const wait=new Promise(r=>release=r);failed.c.enqueueRepositoryTaskC('失败',async()=>{await wait;throw Object.assign(Error('unknown'),{code:'COMMIT_OUTCOME_UNKNOWN'})},'a');let ran=false;failed.c.enqueueRepositoryTaskC('后续',async()=>ran=true,'b');release();await flush();assert(!ran);assert(!failed.c.repositoryTasksPendingC());assert(failed.notices.some(([m])=>m.includes('提交结果待确认')));
 const changed=setup();let go;const waiting=new Promise(r=>go=r);changed.c.enqueueRepositoryTaskC('首项',async()=>waiting,'1');changed.c.enqueueRepositoryTaskC('旧账号任务',async()=>{throw Error('should not execute')},'2');changed.c.S.auth={id:2};go();await flush();await flush();assert(changed.notices.some(([m])=>m.includes('任务未执行')));
 assert(source.includes('read-repositories'));assert(source.includes("if(manual)notify(candidates.length?`已识别 ${candidates.length} 个图床仓库`"));assert(source.includes('beforeunload'));assert(source.includes('modalOriginClientC!==currentClient()'));assert(source.includes('const file=form.elements.file.files[0]'));assert(source.includes('client=>client.deleteGroup(group,files)'));
 assert(source.includes('图片“${result.name}”已上传'));assert(!source.includes('并提交到 GitHub'));assert(!source.includes('repositoryTaskStatus'));assert(!source.includes('后台任务 ${count} 项'));assert(!source.includes('已加入后台队列'));
 console.log('PASS background tasks: FIFO, one completion notice, concise upload text, no duplicate status toast, failure guard, syntax');
 if(typeof process!=='undefined')process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)});
