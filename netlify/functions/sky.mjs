import { getStore } from '@netlify/blobs';
import { randomUUID, randomBytes } from 'node:crypto';

const colors = ['#ffd078','#ff79b9','#80baff','#8affbc','#bc99ff'];

function target(zone) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const base = Date.UTC(2027,0,1);
  let t = base;
  for (let i=0; i<4; i++) {
    const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x=>[x.type,x.value]));
    t += base-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
  }
  return t;
}

const reply = (data,status=200) => Response.json(data,{
  status,
  headers:{'Cache-Control':'no-store'}
});

export default async req => {
  try {
    if(req.method !== 'POST')
      return reply({error:'Método no permitido'},405);

    const b = await req.json();
    const store = getStore({
      name:'deseos2027',
      consistency:'strong'
    });
    const clean = (v,n) => typeof v==='string' ? v.trim().slice(0,n) : '';

    if(b.action==='create') {
      const name=clean(b.name,80);
      const zone=clean(b.zone,100);
      if(!name||!zone)
        return reply({error:'Completa los campos'},400);

      const t=target(zone);
      if(t<=Date.now())
        return reply({error:'Esta celebración ya pasó'},400);

      const id=randomUUID();
      const token=randomBytes(32).toString('hex');

      await store.setJSON('room/'+id,{
        name,zone,target:t,token
      });
      return reply({id,token});
    }

    if(!/^[a-f0-9-]{36}$/.test(b.id||''))
      return reply({error:'Cielo no encontrado'},404);

    const key='room/'+b.id;
    const room=await store.get(key,{type:'json'});

    if(!room)
      return reply({error:'Cielo no encontrado'},404);

    const open=Date.now()>=room.target;

    if(b.action==='edit') {
      if(b.token!==room.token)
        return reply({error:'No autorizado'},403);

      if(open)
        return reply({error:'La celebración ya comenzó'},400);

      const zone=clean(b.zone,100);
      const t=target(zone);

      if(t<=Date.now())
        return reply({error:'Selecciona una zona donde aún no sea 2027'},400);

      await store.setJSON(key,{
        ...room,zone,target:t
      });
      return reply({ok:true});
    }

    const prefix='wish/'+b.id+'/';

    if(b.action==='wish') {
      if(open)
        return reply({error:'La celebración ya comenzó'},400);

      const message=clean(b.message,500);

      if(!message)
        return reply({error:'Escribe un deseo'},400);

      await store.setJSON(prefix+randomUUID(),{
        message,
        author:clean(b.author,60),
        color:colors.includes(b.color)?b.color:colors[0]
      });

      return reply({ok:true});
    }

    if(b.action==='get') {
      const {blobs}=await store.list({prefix});
      const wishes=open?await Promise.all(
        blobs.map(x=>store.get(x.key,{type:'json'}))
      ):[];

      return reply({
        name:room.name,
        zone:room.zone,
        target:room.target,
        open,
        count:blobs.length,
        wishes:wishes.filter(Boolean)
      });
    }

    return reply({error:'Acción desconocida'},400);
  } catch(e) {
    return reply({
      error:'No se pudo completar la solicitud. Revisa la zona horaria o intenta de nuevo.'
    },400);
  }
};
