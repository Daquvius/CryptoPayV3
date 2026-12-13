const normalize=(chain,a)=>chain==='ethereum'?a.toLowerCase():a;
function allocate(db,pools,o){
 if(!['ethereum','solana'].includes(o.chain))throw Error('Unsupported chain');
 const pool=pools[o.chain];
 if(!Array.isArray(pool))throw Error('No dedicated receiving addresses configured');
 db.exec('BEGIN IMMEDIATE');
 try{
  let address;
  for(const a of pool){
   if(typeof a!=='string'||!(o.chain==='ethereum'?/^0x[0-9a-fA-F]{40}$/:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).test(a))continue;
   if(db.prepare('INSERT OR IGNORE INTO reserved_addresses VALUES(?,?)').run(o.chain,normalize(o.chain,a)).changes){address=a;break;}
  }
  if(!address)throw Error('Dedicated receiving address pool exhausted');
  db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?)').run(o.id,o.asset,address,o.amount,o.units,o.created,o.expires,null,o.chain,'Awaiting payment');
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
async function claim(db,o,tx,verify){
 if(o.status!=='Awaiting payment'||!await verify({...o,tx}))return false;
 try{return db.prepare("UPDATE orders SET tx=?,status='Settled' WHERE id=? AND status='Awaiting payment' AND tx IS NULL").run(tx,o.id).changes===1;}catch(e){if(String(e.message).includes('UNIQUE constraint'))return false;throw e;}
}
module.exports={allocate,claim};
