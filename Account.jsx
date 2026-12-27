import {authenticateUser} from './auth.js';
import TripDetails from './TripDetails.jsx';
import React,{useState,useEffect,useRef} from 'react';
import {db} from './client.js';

export function useAccount(){
 const [user,setUser]=useState(undefined);
 const [notice,message]=useState('');
 const [version,refresh]=useState(0);
 const dialog=useRef(null);
 useEffect(()=>{
   const {data}=db.auth.onAuthStateChange((event,session)=>{
     setUser(session?.user??null);
     if(event==='SIGNED_OUT') message('');
   });
   return ()=>data.subscription.unsubscribe();
 },[]);
 async function record(plan,saved=false){
   if(!user){if(saved)dialog.current?.showModal();return}
   const {error}=await db.from('trips').insert({plan,saved});
   if(error) message('Could not store the trip. Check your connection and sign in again.');
   else {
     refresh(n=>n+1);
     if(saved){message('Trip saved.');dialog.current?.showModal()}
   }
 }
 return {user,notice,message,version,dialog,record};
}

export function Account({account,onOpen}){
 const {user,notice,message,version,dialog}=account;
 const [history,tab]=useState(false);
 const [rows,list]=useState([]);
 const [page,paginate]=useState(0);
 const [revision,reload]=useState(0);
 const [open,visible]=useState(false);
 useEffect(()=>{
   const el=dialog.current;
   const observer=new MutationObserver(()=>visible(el.open));
   observer.observe(el,{attributes:true,attributeFilter:['open']});
   return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
   let current=true;
   list([]);
   if(open&&user){
     db.from('trips').select('id,plan,created_at').eq('saved',!history)
       .order('created_at',{ascending:false}).range(page*10,page*10+10)
       .then(({data,error})=>{
         if(!current)return;
         if(error)message('Unable to load your trips.');
         else if(!data.length&&page)paginate(page-1);
         else list(data);
       });
   }
   return ()=>{current=false};
 },[user,version,history,page,revision,open]);
 async function remove(id){
   if(!window.confirm('Remove this entry from your account?'))return;
   const {error}=await db.from('trips').delete().eq('id',id);
   if(error)message(error.message);
   else {message('Entry removed.');reload(n=>n+1)}
 }
 return <>
 <button className="account" onClick={()=>{message('');tab(false);paginate(0);dialog.current.showModal()}}>{user?'My trips':'Sign in'}</button>
 <dialog className={user?"library":""} ref={dialog} aria-label="TripFit account" onClose={()=>{message('');tab(false);paginate(0)}}>
 <div className="heading"><h2>My trips</h2><button onClick={()=>dialog.current.close()}>Close</button></div>
 {notice&&<p role="status">{notice}</p>}

 <p>{user.email}</p>
 <div className="tabs">{['Saved trips','History'].map((name,i)=><button key={name} aria-pressed={history===!!i} onClick={()=>{tab(!!i);paginate(0);message('')}}>{name}</button>)}</div>
 {!rows.length&&<p>No trips here yet.</p>}
 {rows.slice(0,10).map(({id,plan,created_at})=><section key={id}>
 <b>{plan.from.name} → {plan.name}</b>
 <small>{new Date(created_at).toLocaleDateString('en-IN')} · {plan.transport} · ₹{plan.total.toLocaleString('en-IN')}</small>
 <TripDetails p={plan}/>
 <div className="heading"><button onClick={()=>{onOpen(plan);dialog.current.close()}}>Open plan</button><button onClick={()=>remove(id)}>Remove</button></div>
 </section>)}
 <div className="heading">{page>0&&<button onClick={()=>paginate(page-1)}>Previous</button>}{rows.length>10&&<button onClick={()=>paginate(page+1)}>Next</button>}</div>
 <button onClick={async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error)message(error.message);else message('')}}>Sign out</button>
 </dialog></>
}

export function Login({account}){
 const {notice,message}=account;
 const [register,signup]=useState(false);
 const [busy,loading]=useState(false);
 async function authenticate(e){
   e.preventDefault();
   const form=e.currentTarget;
   const credentials=Object.fromEntries(new FormData(form));
   loading(true);message('');
   try{
     const {data,error}=await authenticateUser(db.auth,credentials,register);
     if(error)message(error.message);
     else {
       form.reset();signup(false);
       if(!data.session)message('Check your email to confirm your account, then sign in.');
       else message('');
     }
   }catch(err){message(err instanceof RangeError?err.message:'Unable to connect. Try again.')}finally{loading(false)}
 }

 return <main className="loginPage">
 <div className="loginPanel">
 <div className="loginArt"><strong>TripFit</strong><h2>Your next trip<br/>starts here.</h2></div>
 <form onSubmit={authenticate}>
 <h1>{register?'Create account':'Sign in'}</h1>
 <p>{register?'Create your TripFit account to plan and save trips.':'Sign in to plan your route and access your saved trips.'}</p>
 {notice&&<p role="status" className="authMessage">{notice}</p>}
 <label>Email<input type="email" name="email" autoComplete="email" required/></label>
 <label>Password<input type="password" name="password" autoComplete={register?'new-password':'current-password'} minLength={register?8:1} required/></label>
 <button className="submit" disabled={busy}>{register?'Create account':'Sign in'}</button>
 <button type="button" disabled={busy} onClick={()=>{signup(!register);message('')}}>{register?'Back to sign in':'Create account'}</button>
 </form>
 </div></main>
}
