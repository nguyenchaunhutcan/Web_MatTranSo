const DOCUMENT_TYPES = [
  'Văn bản của Đảng',
  'Văn bản của Nhà nước',
  'Văn bản MTTQ Việt Nam',
  'Văn bản MTTQ thành phố Cần Thơ',
  'Văn bản MTTQ xã Nhơn Ái',
  'Tài liệu tuyên truyền – nghiệp vụ Mặt trận'
];

const ALLOWED_EXT = new Set(['.jpg','.jpeg','.png','.webp','.gif','.pdf','.doc','.docx','.xls','.xlsx','.ppt','.pptx']);
const MIME = {
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif',
  '.pdf':'application/pdf','.doc':'application/msword',
  '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls':'application/vnd.ms-excel','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt':'application/vnd.ms-powerpoint','.pptx':'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}
});
const error = (status, message) => json({error:message}, status);
const cleanText = (value, max = 5000) => String(value ?? '').trim().slice(0, max);
const isIsoDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
const row = result => result || null;
const rows = result => result?.results || [];
const extname = name => { const match=String(name||'').toLowerCase().match(/(\.[a-z0-9]+)$/); return match?.[1] || ''; };
const parseCookies = request => Object.fromEntries(String(request.headers.get('Cookie')||'').split(';').filter(Boolean).map(part=>{const i=part.indexOf('=');return [part.slice(0,i).trim(),decodeURIComponent(part.slice(i+1))]}));
const contentDisposition = (name, mode='inline') => { const safe=String(name||'tep-dinh-kem').replace(/[\r\n"]/g,'_'); return `${mode}; filename="${safe.replace(/[^\x20-\x7E]/g,'_')}"; filename*=UTF-8''${encodeURIComponent(safe)}`; };

function sanitizeHtml(value){
  const allowed=new Set(['p','br','b','strong','i','em','u','h2','h3','h4','ul','ol','li','blockquote','a','img','div','span']);
  return String(value||'').slice(0,200000)
    .replace(/<!--[\s\S]*?-->/g,'')
    .replace(/<(script|style|iframe|object|embed|form|input|button)[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
    .replace(/<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi,(tag,name,attrs)=>{
      name=name.toLowerCase(); if(!allowed.has(name)) return '';
      if(tag.startsWith('</')) return `</${name}>`;
      attrs=attrs.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')
        .replace(/\s+style\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')
        .replace(/(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi,'$1="#"');
      return `<${name}${attrs}>`;
    });
}

function bytesToHex(bytes){return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function hexToBytes(hex){return Uint8Array.from(String(hex||'').match(/.{1,2}/g)||[],x=>parseInt(x,16))}
function constantTimeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0}
async function hashPassword(password, salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)))){
  const iterations=100000;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:hexToBytes(salt),iterations},key,256);
  return `pbkdf2$${iterations}$${salt}$${bytesToHex(bits)}`;
}
async function verifyPassword(password,saved){
  const [kind,iterationsText,salt,expectedHex]=String(saved||'').split('$');
  if(kind!=='pbkdf2'||!iterationsText||!salt||!expectedHex)return false;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const actual=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:hexToBytes(salt),iterations:Number(iterationsText)},key,256);
  return constantTimeEqual(new Uint8Array(actual),hexToBytes(expectedHex));
}

async function settings(env){
  const result=await env.DB.prepare('SELECT key,value FROM settings').all();
  return Object.fromEntries(rows(result).map(x=>[x.key,x.value]));
}
async function currentUser(request,env){
  const token=parseCookies(request).session;if(!token)return null;
  const user=await env.DB.prepare(`SELECT u.id,u.username,u.full_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires_at>? AND u.active=1`).bind(token,new Date().toISOString()).first();
  return row(user);
}
async function requireAuth(request,env,adminOnly=false){
  const user=await currentUser(request,env);
  if(!user)return {response:error(401,'Vui lòng đăng nhập.')};
  if(adminOnly&&user.role!=='admin')return {response:error(403,'Bạn không có quyền thực hiện thao tác này.')};
  return {user};
}
async function readJson(request){try{return await request.json()}catch{throw new Error('Dữ liệu JSON không hợp lệ.')}}
async function uniqueSlug(env,value,ignoreId=0){
  const base=cleanText(value,200).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'bai-viet';
  let slug=base,i=2;
  while(await env.DB.prepare('SELECT 1 found FROM posts WHERE slug=? AND id<>?').bind(slug,Number(ignoreId)||0).first())slug=`${base}-${i++}`;
  return slug;
}

async function publicHome(env){
  const [postsResult,documentsResult,eventsResult,staffResult,siteSettings]=await Promise.all([
    env.DB.prepare(`SELECT p.*,u.full_name author FROM posts p LEFT JOIN users u ON u.id=p.author_id WHERE p.status='published' ORDER BY p.published_at DESC,p.id DESC LIMIT 5`).all(),
    env.DB.prepare('SELECT * FROM documents ORDER BY issue_date DESC,id DESC LIMIT 20').all(),
    env.DB.prepare('SELECT * FROM events ORDER BY event_date DESC,end_date DESC,id DESC LIMIT 20').all(),
    env.DB.prepare('SELECT * FROM staff ORDER BY sort_order ASC,id ASC').all(),
    settings(env)
  ]);
  return {posts:rows(postsResult),documents:rows(documentsResult),events:rows(eventsResult),staff:rows(staffResult),settings:siteSettings};
}

async function listPublicPosts(env,url){
  const page=Math.max(1,Number(url.searchParams.get('page'))||1),limit=Math.min(24,Math.max(1,Number(url.searchParams.get('limit'))||12));
  const q=cleanText(url.searchParams.get('q'),300),category=cleanText(url.searchParams.get('category'),80);
  const where=[`p.status='published'`],bindings=[];
  if(q){where.push('(p.title LIKE ? OR p.excerpt LIKE ?)');bindings.push(`%${q}%`,`%${q}%`)}
  if(category){where.push('p.category=?');bindings.push(category)}
  const clause=where.join(' AND ');
  const count=await env.DB.prepare(`SELECT COUNT(*) total FROM posts p WHERE ${clause}`).bind(...bindings).first();
  const total=Number(count?.total||0),pages=Math.max(1,Math.ceil(total/limit)),safePage=Math.min(page,pages);
  const [items,categories]=await Promise.all([
    env.DB.prepare(`SELECT p.*,u.full_name author FROM posts p LEFT JOIN users u ON u.id=p.author_id WHERE ${clause} ORDER BY p.published_at DESC,p.id DESC LIMIT ? OFFSET ?`).bind(...bindings,limit,(safePage-1)*limit).all(),
    env.DB.prepare(`SELECT DISTINCT category FROM posts WHERE status='published' AND category<>'' ORDER BY category COLLATE NOCASE`).all()
  ]);
  return {items:rows(items),page:safePage,pages,total,categories:rows(categories).map(x=>x.category)};
}

async function listPublicDocuments(env,url){
  const page=Math.max(1,Number(url.searchParams.get('page'))||1),limit=Math.min(50,Math.max(1,Number(url.searchParams.get('limit'))||10));
  const q=cleanText(url.searchParams.get('q'),300),type=cleanText(url.searchParams.get('type'),100),month=Number(url.searchParams.get('month'))||0,year=Number(url.searchParams.get('year'))||0;
  const where=['1=1'],bindings=[];
  if(q){where.push('title LIKE ?');bindings.push(`%${q}%`)}
  if(type){where.push('document_type=?');bindings.push(type)}
  if(month){where.push(`CAST(substr(issue_date,6,2) AS INTEGER)=?`);bindings.push(month)}
  if(year){where.push(`CAST(substr(issue_date,1,4) AS INTEGER)=?`);bindings.push(year)}
  const clause=where.join(' AND ');
  const count=await env.DB.prepare(`SELECT COUNT(*) total FROM documents WHERE ${clause}`).bind(...bindings).first();
  const total=Number(count?.total||0),pages=Math.max(1,Math.ceil(total/limit)),safePage=Math.min(page,pages);
  const [items,years]=await Promise.all([
    env.DB.prepare(`SELECT * FROM documents WHERE ${clause} ORDER BY issue_date DESC,id DESC LIMIT ? OFFSET ?`).bind(...bindings,limit,(safePage-1)*limit).all(),
    env.DB.prepare(`SELECT DISTINCT CAST(substr(issue_date,1,4) AS INTEGER) year FROM documents WHERE issue_date<>'' ORDER BY year DESC`).all()
  ]);
  return {items:rows(items),page:safePage,pages,total,types:DOCUMENT_TYPES,years:rows(years).map(x=>x.year).filter(Boolean)};
}

async function serveUpload(env,key,downloadName='',download=false){
  const object=await env.FILES.get(key);if(!object)return error(404,'Không tìm thấy tệp trên máy chủ.');
  const headers=new Headers();object.writeHttpMetadata(headers);headers.set('ETag',object.httpEtag);headers.set('X-Content-Type-Options','nosniff');
  const extension=extname(key),contentType=MIME[extension];
  if(contentType)headers.set('Content-Type',contentType);
  headers.set('Cache-Control',download?'private, no-store':'public, max-age=604800');
  if(download)headers.set('Content-Disposition',contentDisposition(downloadName||key,'attachment'));
  else if(extension==='.pdf')headers.set('Content-Disposition',contentDisposition(downloadName||key,'inline'));
  return new Response(object.body,{headers});
}
function ownedUploadUrls(...values){
  const found=new Set();
  for(const value of values){
    const text=Array.isArray(value)?value.join(' '):String(value||'');
    for(const match of text.matchAll(/\/uploads\/[A-Za-z0-9._%+-]+/g))found.add(match[0]);
  }
  return [...found];
}
async function uploadStillUsed(env,url){
  const like=`%${url}%`;
  return Boolean(await env.DB.prepare(`
    SELECT 1 used FROM posts WHERE cover_image=? OR gallery LIKE ? OR content LIKE ?
    UNION ALL SELECT 1 FROM documents WHERE file_url=?
    UNION ALL SELECT 1 FROM events WHERE file_url=?
    UNION ALL SELECT 1 FROM staff WHERE avatar=?
    LIMIT 1
  `).bind(url,like,like,url,url,url).first());
}
async function deleteUnusedUploads(env,...values){
  for(const url of ownedUploadUrls(...values)){
    try{
      if(await uploadStillUsed(env,url))continue;
      const key=decodeURIComponent(url.slice(9));if(!key||key.includes('/')||key.includes('\\'))continue;
      await env.FILES.delete(key);
      await env.DB.prepare('DELETE FROM file_cleanup_queue WHERE url=?').bind(url).run();
    }catch(err){
      console.error('R2 cleanup failed',url,err);
      await env.DB.prepare(`INSERT INTO file_cleanup_queue(url,created_at,attempts,last_error) VALUES(?,?,1,?) ON CONFLICT(url) DO UPDATE SET attempts=attempts+1,last_error=excluded.last_error`).bind(url,new Date().toISOString(),cleanText(err?.message||err,1000)).run();
    }
  }
}
async function retryFileCleanup(env,limit=10){
  const pending=rows(await env.DB.prepare('SELECT url FROM file_cleanup_queue ORDER BY created_at ASC LIMIT ?').bind(limit).all());
  if(pending.length)await deleteUnusedUploads(env,pending.map(item=>item.url));
}

async function uploadFiles(request,env){
  const form=await request.formData(),files=form.getAll('files').filter(x=>x&&typeof x.arrayBuffer==='function');
  if(!files.length)return error(400,'Chưa chọn tệp.');
  const uploaded=[];
  for(const file of files){
    const ext=extname(file.name);if(!ALLOWED_EXT.has(ext))return error(400,'Định dạng tệp không được hỗ trợ.');
    if(file.size>25*1024*1024)return error(413,'Mỗi tệp tải lên không được vượt quá 25 MB.');
    const base=String(file.name).slice(0,-ext.length).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,70)||'tep';
    const key=`${Date.now()}-${crypto.randomUUID().slice(0,8)}-${base}${ext}`;
    await env.FILES.put(key,file.stream(),{httpMetadata:{contentType:file.type||MIME[ext]||'application/octet-stream'},customMetadata:{originalName:file.name}});
    uploaded.push({url:`/uploads/${key}`,name:file.name,size:file.size,type:file.type||MIME[ext]||'application/octet-stream'});
  }
  return json({files:uploaded},201);
}

async function listAdmin(env,name){
  const orders={posts:'p.published_at DESC,p.id DESC',documents:'issue_date DESC,id DESC',events:'event_date DESC,end_date DESC,id DESC',staff:'sort_order ASC,id ASC',users:'id ASC'};
  if(name==='posts')return rows(await env.DB.prepare(`SELECT p.*,u.full_name author FROM posts p LEFT JOIN users u ON u.id=p.author_id ORDER BY ${orders.posts}`).all());
  return rows(await env.DB.prepare(`SELECT * FROM ${name} ORDER BY ${orders[name]}`).all());
}

async function dashboard(env){
  const [counts,recent]=await Promise.all([
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM posts) posts,(SELECT COUNT(*) FROM documents) documents,(SELECT COUNT(*) FROM events) events,(SELECT COUNT(*) FROM staff) staff`).first(),
    env.DB.prepare('SELECT * FROM posts ORDER BY published_at DESC,id DESC LIMIT 5').all()
  ]);
  return {stats:counts,recent:rows(recent)};
}

async function handleApi(request,env,url){
  const parts=url.pathname.split('/').filter(Boolean),method=request.method;
  if(method==='GET'&&url.pathname==='/api/health')return json({ok:true,storage:'cloudflare',database:'D1',files:'R2'});
  if(method==='GET'&&url.pathname==='/api/public/home')return json(await publicHome(env));
  if(method==='GET'&&url.pathname==='/api/public/posts')return json(await listPublicPosts(env,url));
  if(method==='GET'&&url.pathname==='/api/public/documents')return json(await listPublicDocuments(env,url));
  if(method==='GET'&&parts[1]==='documents'&&parts[2]&&parts[3]==='download'){
    const document=await env.DB.prepare('SELECT * FROM documents WHERE id=?').bind(Number(parts[2])).first();
    if(!document||!document.file_url||document.file_url==='#')return error(404,'Tài liệu chưa có tệp đính kèm.');
    if(/^https?:\/\//i.test(document.file_url))return Response.redirect(document.file_url,302);
    if(!String(document.file_url).startsWith('/uploads/'))return error(404,'Đường dẫn tệp không hợp lệ.');
    return serveUpload(env,decodeURIComponent(document.file_url.slice(9)),document.file_name,true);
  }
  if(method==='GET'&&parts[1]==='posts'&&parts[2]){
    const post=await env.DB.prepare(`SELECT p.*,u.full_name author FROM posts p LEFT JOIN users u ON u.id=p.author_id WHERE p.status='published' AND (p.slug=? OR p.id=?)`).bind(parts[2],Number(parts[2])||0).first();
    return post?json(post):error(404,'Không tìm thấy bài viết.');
  }
  if(method==='POST'&&url.pathname==='/api/login'){
    const body=await readJson(request),user=await env.DB.prepare('SELECT * FROM users WHERE username=? AND active=1').bind(cleanText(body.username,80)).first();
    if(!user||!await verifyPassword(String(body.password||''),user.password_hash))return error(401,'Tên đăng nhập hoặc mật khẩu chưa đúng.');
    const token=bytesToHex(crypto.getRandomValues(new Uint8Array(32))),expires=new Date(Date.now()+7*86400000).toISOString();
    await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(new Date().toISOString()),env.DB.prepare('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)').bind(token,user.id,expires)]);
    const secure=url.protocol==='https:'?'; Secure':'';
    return json({user:{id:user.id,username:user.username,full_name:user.full_name,role:user.role}},200,{'Set-Cookie':`session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`});
  }
  if(method==='POST'&&url.pathname==='/api/logout'){
    const token=parseCookies(request).session;if(token)await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(token).run();
    const secure=url.protocol==='https:'?'; Secure':'';
    return json({ok:true},200,{'Set-Cookie':`session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`});
  }
  if(method==='GET'&&url.pathname==='/api/session')return json({user:await currentUser(request,env)});

  const auth=await requireAuth(request,env);if(auth.response)return auth.response;const user=auth.user;
  if(method==='GET'&&url.pathname==='/api/admin/dashboard'){await retryFileCleanup(env);return json(await dashboard(env));}
  if(method==='POST'&&url.pathname==='/api/upload')return uploadFiles(request,env);

  if(parts[2]==='posts'){
    if(method==='GET')return json(await listAdmin(env,'posts'));
    if(method==='POST'){
      const b=await readJson(request);if(!cleanText(b.title)||!cleanText(b.content))return error(400,'Vui lòng nhập tiêu đề và nội dung.');
      const now=new Date().toISOString(),slug=await uniqueSlug(env,b.title);
      const result=await env.DB.prepare(`INSERT INTO posts(title,slug,category,excerpt,content,cover_image,gallery,external_link,status,author_id,published_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(cleanText(b.title,300),slug,cleanText(b.category,80)||'Khác',cleanText(b.excerpt,700),sanitizeHtml(b.content),cleanText(b.cover_image,1000),JSON.stringify(Array.isArray(b.gallery)?b.gallery:[]),cleanText(b.external_link,1500),b.status==='draft'?'draft':'published',user.id,b.published_at||now,now).run();
      return json({id:result.meta.last_row_id},201);
    }
    const id=Number(parts[3]);if(!id)return error(400,'Mã bài viết không hợp lệ.');
    if(method==='PUT'){
      const previous=await env.DB.prepare('SELECT cover_image,gallery,content FROM posts WHERE id=?').bind(id).first();if(!previous)return error(404,'Không tìm thấy bài viết.');
      const b=await readJson(request),result=await env.DB.prepare(`UPDATE posts SET title=?,category=?,excerpt=?,content=?,cover_image=?,gallery=?,external_link=?,status=?,updated_at=? WHERE id=?`).bind(cleanText(b.title,300),cleanText(b.category,80)||'Khác',cleanText(b.excerpt,700),sanitizeHtml(b.content),cleanText(b.cover_image,1000),JSON.stringify(Array.isArray(b.gallery)?b.gallery:[]),cleanText(b.external_link,1500),b.status==='draft'?'draft':'published',new Date().toISOString(),id).run();
      if(result.meta.changes)await deleteUnusedUploads(env,previous.cover_image,previous.gallery,previous.content);
      return result.meta.changes?json({ok:true}):error(404,'Không tìm thấy bài viết.');
    }
    if(method==='DELETE'){const previous=await env.DB.prepare('SELECT cover_image,gallery,content FROM posts WHERE id=?').bind(id).first(),result=await env.DB.prepare('DELETE FROM posts WHERE id=?').bind(id).run();if(result.meta.changes&&previous)await deleteUnusedUploads(env,previous.cover_image,previous.gallery,previous.content);return result.meta.changes?json({ok:true}):error(404,'Không tìm thấy bài viết.')}
  }

  const resources={
    documents:{fields:['title','document_type','issue_date','file_url','file_name']},
    events:{fields:['title','event_date','end_date','start_time','location','participants','description','file_url'],admin:true},
    staff:{fields:['full_name','position','phone','email','avatar','sort_order'],admin:true}
  };
  const resource=parts[2],spec=resources[resource];
  if(spec){
    if(method==='GET')return json(await listAdmin(env,resource));
    if(spec.admin&&user.role!=='admin')return error(403,'Bạn không có quyền thực hiện thao tác này.');
    const values=b=>spec.fields.map(f=>f==='sort_order'?Number(b[f]||0):f==='document_type'?(DOCUMENT_TYPES.includes(cleanText(b[f],100))?cleanText(b[f],100):DOCUMENT_TYPES[0]):cleanText(b[f],f==='description'?5000:1000));
    if(method==='POST'){
      let b=await readJson(request);
      if(resource==='events'){
        const title=cleanText(b.title,300),fromDate=cleanText(b.event_date,10),toDate=cleanText(b.end_date,10),fileUrl=cleanText(b.file_url,1000);
        if(!title)return error(400,'Vui lòng nhập nội dung hoạt động.');
        if(!isIsoDate(fromDate)||!isIsoDate(toDate))return error(400,'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
        if(toDate<fromDate)return error(400,'Ngày kết thúc không được trước ngày bắt đầu.');
        if(!fileUrl)return error(400,'Vui lòng đính kèm tệp lịch PDF.');
        b={...b,title,event_date:fromDate,end_date:toDate,start_time:'',location:'',participants:'',description:'',file_url:fileUrl};
      }
      const columns=[...spec.fields,'created_at'],marks=columns.map(()=>'?').join(','),result=await env.DB.prepare(`INSERT INTO ${resource}(${columns.join(',')}) VALUES(${marks})`).bind(...values(b),new Date().toISOString()).run();
      return json({id:result.meta.last_row_id},201);
    }
    const id=Number(parts[3]);if(!id)return error(400,'Mã dữ liệu không hợp lệ.');
    if(method==='PUT'){
      let b=await readJson(request);
      const previous=await env.DB.prepare(`SELECT * FROM ${resource} WHERE id=?`).bind(id).first();if(!previous)return error(404,'Không tìm thấy dữ liệu.');
      if(resource==='events'){
        const title=cleanText(b.title,300),fromDate=cleanText(b.event_date,10),toDate=cleanText(b.end_date,10),fileUrl=cleanText(b.file_url,1000);
        if(!title)return error(400,'Vui lòng nhập nội dung hoạt động.');
        if(!isIsoDate(fromDate)||!isIsoDate(toDate))return error(400,'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
        if(toDate<fromDate)return error(400,'Ngày kết thúc không được trước ngày bắt đầu.');
        if(!fileUrl)return error(400,'Vui lòng đính kèm tệp lịch PDF.');
        b={...b,title,event_date:fromDate,end_date:toDate,start_time:'',location:'',participants:'',description:'',file_url:fileUrl};
      }
      const set=spec.fields.map(f=>`${f}=?`).join(','),result=await env.DB.prepare(`UPDATE ${resource} SET ${set} WHERE id=?`).bind(...values(b),id).run();
      if(result.meta.changes)await deleteUnusedUploads(env,resource==='staff'?previous.avatar:previous.file_url);
      return result.meta.changes?json({ok:true}):error(404,'Không tìm thấy dữ liệu.');
    }
    if(method==='DELETE'){const previous=await env.DB.prepare(`SELECT * FROM ${resource} WHERE id=?`).bind(id).first(),result=await env.DB.prepare(`DELETE FROM ${resource} WHERE id=?`).bind(id).run();if(result.meta.changes&&previous)await deleteUnusedUploads(env,resource==='staff'?previous.avatar:previous.file_url);return result.meta.changes?json({ok:true}):error(404,'Không tìm thấy dữ liệu.')}
  }

  if(parts[2]==='users'){
    if(user.role!=='admin')return error(403,'Bạn không có quyền thực hiện thao tác này.');
    if(method==='GET')return json((await listAdmin(env,'users')).map(({password_hash,...item})=>item));
    if(method==='POST'){
      const b=await readJson(request);if(!b.username||!b.password||!b.full_name)return error(400,'Vui lòng nhập đủ thông tin tài khoản.');
      const username=cleanText(b.username,80);if(await env.DB.prepare('SELECT 1 found FROM users WHERE username=?').bind(username).first())return error(409,'Tên đăng nhập đã tồn tại.');
      const result=await env.DB.prepare(`INSERT INTO users(username,password_hash,full_name,role,active,created_at) VALUES(?,?,?,?,1,?)`).bind(username,await hashPassword(String(b.password)),cleanText(b.full_name,200),b.role==='admin'?'admin':'editor',new Date().toISOString()).run();
      return json({id:result.meta.last_row_id},201);
    }
    const id=Number(parts[3]);
    if(method==='PUT'&&id){
      const target=await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();if(!target)return error(404,'Không tìm thấy tài khoản.');
      const b=await readJson(request),passwordHash=b.password?await hashPassword(String(b.password)):target.password_hash;
      await env.DB.prepare(`UPDATE users SET full_name=?,role=?,active=?,password_hash=? WHERE id=?`).bind(cleanText(b.full_name,200),b.role==='admin'?'admin':'editor',Number(b.active)===0?0:1,passwordHash,id).run();return json({ok:true});
    }
  }
  if(parts[2]==='settings'){
    if(method==='GET')return json(await settings(env));
    if(method==='PUT'){
      if(user.role!=='admin')return error(403,'Bạn không có quyền thực hiện thao tác này.');
      const b=await readJson(request),statements=[];
      for(const key of ['feedback_url','fanpage_url','google_maps_url'])if(key in b)statements.push(env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,cleanText(b[key],1000)));
      if(statements.length)await env.DB.batch(statements);return json({ok:true});
    }
  }
  return error(404,'Không tìm thấy chức năng.');
}

async function handleRequest(request,env){
  const url=new URL(request.url);
  if(url.pathname.startsWith('/api/'))return handleApi(request,env,url);
  if(url.pathname.startsWith('/uploads/'))return serveUpload(env,decodeURIComponent(url.pathname.slice(9)));
  if(url.pathname==='/quan-tri'||url.pathname==='/quan-tri/')return env.ASSETS.fetch(new Request(new URL('/admin.html',url),request));
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request,env){
    try{return await handleRequest(request,env)}catch(err){console.error(err);return error(500,'Có lỗi xảy ra trên máy chủ.')}
  }
};
