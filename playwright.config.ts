import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:"tests",
  testMatch:"**/*.spec.ts",
  fullyParallel:false,
  workers:1,
  use:{
    baseURL:"http://127.0.0.1:5173",browserName:"chromium",headless:true,
    launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}:{}
  },
  webServer:[
    {command:"node --experimental-strip-types tests/e2e-server.ts",url:"http://127.0.0.1:3001/api/health",reuseExistingServer:false,timeout:20000},
    {command:"npm run dev:web",url:"http://127.0.0.1:5173",reuseExistingServer:false,timeout:30000}
  ]
});
