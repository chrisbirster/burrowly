import { test, expect } from "@playwright/test";
import { generate } from "../shared/puzzle.ts";

test("puzzle UI: responsive board, marks, clash, undo, hints, solve, resume and practice",async({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  const cells=page.locator("[data-cell]");
  await expect(cells).toHaveCount(36);
  await expect(page.getByRole("heading",{name:"Beaver Logic"})).toBeVisible();
  await cells.nth(0).click();await expect(cells.nth(0)).toHaveAttribute("data-state","beaver");
  await cells.nth(1).click();await expect(cells.nth(0)).toHaveClass(/b-bad/);
  await page.getByRole("button",{name:"Undo"}).click();await expect(cells.nth(1)).toHaveAttribute("data-state","");
  await page.getByRole("button",{name:"Mark empty"}).click();await cells.nth(2).click();await expect(cells.nth(2)).toHaveAttribute("data-state","x");
  await page.getByRole("button",{name:"Hint"}).click();await expect(page.getByRole("status")).not.toBeEmpty();
  await page.getByRole("button",{name:"4×4"}).click();await expect(cells).toHaveCount(16);
  await page.getByRole("button",{name:"Place beaver"}).click();
  // Ensure the browser and test use the same local date, not a different UTC date.
  const day=await page.locator(".b-date").innerText();
  const puzzle=generate(4,"daily:"+day+":4");
  for(const i of puzzle.solution)await cells.nth(i).click();
  await expect(page.getByRole("status")).toContainText("Riverbank complete");
  await expect(cells.nth(0)).toBeDisabled();
  await page.reload();await page.getByRole("button",{name:"4×4"}).click();
  await expect(page.getByRole("status")).toContainText("Riverbank complete");
  await page.getByRole("button",{name:"New practice puzzle"}).click();
  await expect(page.locator(".b-date")).toHaveText("Practice habitat");await expect(cells.nth(0)).toBeEnabled();
  expect(await page.locator("body").evaluate(el=>el.scrollWidth<=window.innerWidth)).toBeTruthy();
  expect(errors).toEqual([]);
});
test("email magic link: same browser confirmation, account route and logout",async({page,request})=>{
  const email="playwright@example.test";
  await page.goto("/login");await page.getByLabel("Email address").fill(email);
  await page.getByRole("button",{name:"Send magic link"}).click();
  await expect(page.getByRole("status")).toContainText("Check your inbox");
  const response=await request.get("http://127.0.0.1:3001/test-only/link?email="+email);
  const {link}=await response.json();expect(link).toContain("/auth/verify#token=");
  await page.goto(link);await expect(page.getByRole("heading",{name:"Confirm sign-in"})).toBeVisible();
  await page.getByRole("button",{name:"Sign in to Burrowly"}).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(email,{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Sign out"}).click();await expect(page).toHaveURL(/\/login$/);
  await page.goto("/account");await expect(page.getByText("You're not signed in.")).toBeVisible();
});
