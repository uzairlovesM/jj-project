import {test,expect} from '@playwright/test';
test('home page renders the Nexora product and navigation',async({page})=>{await page.goto('/');await expect(page.getByRole('link',{name:/NEXORA/i})).toBeVisible();await expect(page.getByRole('heading',{name:/Your people\. Your questions\. Your moment\./i})).toBeVisible();await expect(page.getByRole('link',{name:/Start building free/i}).first()).toBeVisible();});
test('login page offers Google sign-in',async({page})=>{await page.goto('/login');await expect(page.getByRole('button',{name:/Continue with Google/i})).toBeVisible();});
