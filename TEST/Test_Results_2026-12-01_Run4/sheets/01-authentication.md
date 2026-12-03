# 1. Authentication (`AUTH`)

- **Mã Module**: `AUTH`
- **Yêu cầu liên kết**: `FR12 / US-FR12-01 / NFR03`
- **Tổng số Test Case trong Sheet**: **23**
- **Trạng thái kiểm chứng (Lần 4)**: **PASS**
- **Bằng chứng tự động (BE/FE)**: `test_authentication.py, test_supabase_session_flow.py`

## Danh Sách Chi Tiết Test Cases

| STT | Test Case ID | Req ID | Mô tả Test Case | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Trạng thái kiểm chứng |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `TC_001` | FR12 UI check | Verify sign-up page [P1-Critical] | Signed out; Sign Up page. | 1. Open Sign Up. 2. Inspect form and navigation links. | None | CastraVision branding, account title, Work Email, Password, Confirm Password, Create Account, and login/legal links are visible. | PASS |
| 2 | `TC_002` | FR12 US-FR12-01 | Submit an empty sign-up form [P2-High] | Sign Up page. | 1. Leave all fields blank. 2. Click Create Account. | Email, password, confirmation: blank | Required-field errors appear; no registration request is sent. | PASS |
| 3 | `TC_003` | FR12 US-FR12-01 | Reject malformed sign-up email [P2-High] | Sign Up page. | 1. Enter each invalid email with matching valid passwords. 2. Click Create Account. | test, test@, @gmail.com, testgmail.com, test@@gmail.com, test@gmail, test@gmail., test..abc@gmail.com, .test@gmail.com, test.@gmail.com, test @gmail.com, test@ gmail.com, test@gmail .com, test@.gmail.com, test@gmail..com, test@gmail_com, test@gmail,com, test@gmail/com | Invalid email is rejected with a validation message; no registration request is sent. | PASS |
| 4 | `TC_004` | FR12 US-FR12-01 | Reject duplicate registration email [P2-High] | Existing account; Sign Up page. | 1. Enter the existing email and matching valid passwords. 2. Click Create Account. | Existing account email | Registration Notice shows that the email already exists; no duplicate account is created. | PASS |
| 5 | `TC_005` | FR12 UI check | Dismiss registration notice [P4-Low] | Registration Notice is visible. | 1. Click the notice close icon. | None | Registration Notice disappears. | PASS |
| 6 | `TC_006` | FR12 UI check | Toggle sign-up password visibility [P4-Low] | Sign Up page. | 1. Enter a password. 2. Click the eye icon twice. | Any password | First click reveals the password; second click masks it. | PASS |
| 7 | `TC_007` | FR12 US-FR12-01 | Reject mismatched password confirmation [P2-High] | Sign Up page. | 1. Enter a valid email and different password/confirmation. 2. Click Create Account. | Password=Valid@123; Confirm=Valid@124 | Confirmation mismatch is reported; no registration request is sent. | PASS |
| 8 | `TC_008` | FR12 US-FR12-01 | Register successfully [P1-Critical] | Unused email; Sign Up page. | 1. Enter valid email and matching passwords. 2. Click Create Account. | New email; valid password and confirmation | Account is created; user is directed to login or the documented onboarding flow. | PASS |
| 9 | `TC_009` | FR12 UI check | Navigate from sign-up to login [P3-Medium] | Sign Up page. | 1. Click Log In. | None | Log In page opens. | PASS |
| 10 | `TC_010` | FR12 UI check | Open Terms of Service from sign-up [P3-Medium] | Sign Up page. | 1. Click Terms of Service. | None | The linked Terms of Service page opens. | PASS |
| 11 | `TC_011` | FR12 UI check | Open Privacy Policy from sign-up [P3-Medium] | Sign Up page. | 1. Click Privacy Policy. | None | The linked Privacy Policy page opens. | PASS |
| 12 | `TC_012` | FR12 UI check | Verify login page [P1-Critical] | Signed out; Log In page. | 1. Open Log In. 2. Inspect the form and links. | None | CastraVision branding, Welcome back, Work Email, masked Password with eye icon, Log In, Sign Up, legal/security links and copyright are visible. | PASS |
| 13 | `TC_013` | FR12 US-FR12-01 | Submit an empty login form [P2-High] | Log In page. | 1. Leave email and password blank. 2. Click Log In. | Email, password: blank | Required-field errors appear; no login request is sent. | PASS |
| 14 | `TC_014` | FR12 US-FR12-01 | Reject malformed login email [P2-High] | Log In page. | 1. Enter each invalid email and a password. 2. Click Log In. | test, test@, @gmail.com, testgmail.com, test@@gmail.com, test@gmail, test@gmail., test..abc@gmail.com, .test@gmail.com, test.@gmail.com, test @gmail.com, test@ gmail.com, test@gmail .com, test@.gmail.com, test@gmail..com, test@gmail_com, test@gmail,com, test@gmail/com | Invalid email is rejected; no login request is sent. | PASS |
| 15 | `TC_015` | FR12 US-FR12-01 | Reject login with unregistered email [P2-High] | Log In page; email is not registered. | 1. Enter the unregistered email and password. 2. Click Log In. | Unregistered email; any password | Login is rejected with an authentication error; no session or redirect to protected pages. | PASS |
| 16 | `TC_016` | FR12 US-FR12-01 | Reject incorrect login password [P2-High] | Registered account; Log In page. | 1. Enter the registered email and wrong password. 2. Click Log In. | Registered email; wrong password | Authentication fails; no session is issued; login form remains available. | PASS |
| 17 | `TC_017` | FR12 UI check | Toggle login password visibility [P4-Low] | Log In page. | 1. Enter a password. 2. Click the eye icon twice. | Any password | Password is revealed, then masked. | PASS |
| 18 | `TC_018` | FR12 UI check | Trim leading and trailing email spaces [P3-Medium] | Registered account; Log In page. | 1. Enter email surrounded by spaces and correct password. 2. Click Log In. | " test@gmail.com "; correct password | Outer whitespace is trimmed; valid credentials authenticate successfully. | PASS |
| 19 | `TC_019` | FR12 US-FR12-01 | Authenticate with valid credentials [P1-Critical] | Active registered account. | 1. Enter correct email and password. 2. Click Log In. | Registered email; correct password | Authentication succeeds; JWT session is issued and the authorized landing page opens. | PASS |
| 20 | `TC_020` | FR12 UI check | Navigate from login to sign-up [P3-Medium] | Log In page. | 1. Click Sign Up. | None | Sign Up page opens. | PASS |
| 21 | `TC_021` | FR12 UI check | Open Terms of Service from login [P3-Medium] | Log In page. | 1. Click Terms of Service. | None | The linked Terms of Service page opens. | PASS |
| 22 | `TC_022` | FR12 UI check | Open Privacy Policy from login [P3-Medium] | Log In page. | 1. Click Privacy Policy. | None | The linked Privacy Policy page opens. | PASS |
| 23 | `TC_023` | FR12 UI check | Open Security & Compliance from login [P3-Medium] | Log In page. | 1. Click Security & Compliance. | None | The linked Security & Compliance page opens. | PASS |
