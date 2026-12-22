import { createSignal, Show, onCleanup } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { api } from "../lib/api.ts";
import type { Account } from "../lib/api.ts";

export function Login(){
  const [email,setEmail]=createSignal(""),[busy,setBusy]=createSignal(false),[message,setMessage]=createSignal(""),[error,setError]=createSignal("");
  async function submit(e:SubmitEvent){e.preventDefault();if(busy())return;setBusy(true);setError("");setMessage("");try{await api("/auth/request",{email:email()});setMessage("Check your inbox. Open the newest sign-in link in this browser.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  return <main class="auth-card"><h1>Welcome to the burrow.</h1><p>Enter your email and we'll send a one-time link. No password needed. Open the link in the same browser where you requested it.</p><form onSubmit={submit}><label for="email">Email address</label><input id="email" type="email" maxlength={254} required autocomplete="email" value={email()} onInput={e=>setEmail(e.currentTarget.value)}/><button disabled={busy()}>{busy()?"Sending…":"Send magic link"}</button></form><p role="status" class="ok">{message()}</p><Show when={error()}><p class="error" role="alert">{error()}</p></Show><p class="fine">Your email is used for authentication. You can play without an account.</p><a href="/">Back to Beaver Logic</a></main>;
}
export function Verify(){
  const navigate=useNavigate();
  // A URL-fragment token is not transmitted to the server by navigation.
  const token=new URLSearchParams(window.location.hash.slice(1)).get("token")??"";
  // Remove it from the address bar without consuming it. In case of reload the user reopens the email.
  if(token)window.history.replaceState(window.history.state,"",window.location.pathname+window.location.search);
  const [busy,setBusy]=createSignal(false),[error,setError]=createSignal("");
  async function verify(){if(busy())return;setBusy(true);setError("");try{await api("/auth/verify",{token});navigate("/account",{replace:true});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  return <main class="auth-card"><h1>Confirm sign-in</h1><p>Click below to sign in. Use the same browser that requested the link. It can be used once and expires in 15 minutes.</p><Show when={token} fallback={<p>No sign-in token was provided. <a href="/login">Request a new link.</a></p>}><button disabled={busy()} onClick={verify}>{busy()?"Signing in…":"Sign in to Burrowly"}</button></Show><Show when={error()}><p role="alert" class="error">{error()} <a href="/login">Request a new link.</a></p></Show></main>;
}
export function AccountPage(){
  const navigate=useNavigate(),[user,setUser]=createSignal<Account|null>(null),[loading,setLoading]=createSignal(true),[error,setError]=createSignal("");
  let active=true;onCleanup(()=>{active=false;});
  void api<{user:Account|null}>("/auth/me").then(r=>{if(active)setUser(r.user);}).catch(e=>{if(active)setError((e as Error).message);}).finally(()=>{if(active)setLoading(false);});
  async function logout(){try{await api("/auth/logout",{});navigate("/login",{replace:true});}catch(e){setError((e as Error).message);}}
  return <main class="auth-card"><h1>Your account</h1><Show when={!loading()} fallback={<p>Loading account…</p>}><Show when={user()} fallback={<><p>You're not signed in.</p><a class="primary-link" href="/login">Sign in with email</a></>}>{u=><><p>Signed in as <strong>{u().email}</strong></p><p class="fine">Puzzle progress is local to this browser for now.</p><button onClick={logout}>Sign out</button></>}</Show></Show><Show when={error()}><p role="alert" class="error">{error()}</p></Show><a href="/">Play Beaver Logic</a></main>;
}
