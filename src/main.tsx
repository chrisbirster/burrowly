import { render } from "@solidjs/web";
import { createRouter } from "@solidjs/router";
import GamePage from "./pages/Game.tsx";
import { Login, Verify, AccountPage } from "./pages/Auth.tsx";
import "./styles.css";

function NotFound(){return <main class="auth-card"><h1>Lost in the woods?</h1><p>This page doesn't exist.</p><a class="primary-link" href="/">Return to the puzzle</a></main>;}
const Router=createRouter({routes:[
  {path:"/",component:GamePage},
  {path:"/login",component:Login},
  {path:"/auth/verify",component:Verify},
  {path:"/account",component:AccountPage},
  {path:"*404",component:NotFound}
]});
render(()=><Router>{props=><><header class="site-nav"><a class="brand" href="/" aria-label="Burrowly home"><span aria-hidden="true">🦫</span>burrowly.</a><nav aria-label="Main navigation"><a href="/">Play</a><a href="/account">Account</a><a href="/login">Sign in</a></nav></header>{props.children}</>}</Router>,document.getElementById("root")!);
