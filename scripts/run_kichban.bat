@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title CastraVision - Kich ban Demo Thuyet trinh

:: Chuyen ve thu muc goc cua du an
cd /d "%~dp0.."

:MAIN_MENU
cls
echo ===================================================================================
echo                     CASTRAVISION - KICH BAN DEMO THUYET TRINH
echo               Du an: Nen tang Toi uu Tiep thi Da kenh (Capstone Demo)
echo ===================================================================================
echo  Doanh nghiep : GreenStep Viet Nam -- Demo
echo  Workspace ID : 42f901f0-39d5-443b-a951-a10f55e9cddc
echo  Co so du lieu: Supabase Hosted (oviqgptccjjdaaqxabwv)
echo -----------------------------------------------------------------------------------
echo  [1] Khoi dong he thong Full Stack (Backend 8000 + Frontend 5173 + Mo trinh duyet)
echo.
echo  --- CAC KICH BAN THEO VAI TRO (CASTRAVISION_KICHBAN.DOCX) ---
echo  [2] Kich ban 1: EMPLOYEE          - Nhan nhiem vu, Soan thao, Thu nghiem Brand Safety
echo  [3] Kich ban 2: LEADER            - Dieu phoi Team, Yeu cau chinh sua, Phe duyet
echo  [4] Kich ban 3: MARKETING MANAGER - Quan tri doanh nghiep, Phan Team, Brand Safety
echo  [5] Kich ban 4: SYSTEM ADMIN      - Quan tri nen tang SaaS, Bao mat Tenant Isolation
echo.
echo  --- TIEN ICH HO TRO DEMO VA KIEM TRA ---
echo  [6] Kich ban 5: Mo nhanh MOCKUP PREVIEW (/dashboard-preview - Khong can backend)
echo  [7] Mo file tai lieu phan tich va huong dan (docs\results_kichban.m)
echo  [8] Kiem tra chat luong code (npm run lint + build)
echo  [0] Thoat
echo ===================================================================================
set /p "CHOICE=Nhap lua chon cua ban (0-8): "

if "%CHOICE%"=="1" goto START_SYSTEM
if "%CHOICE%"=="2" goto SCENARIO_EMPLOYEE
if "%CHOICE%"=="3" goto SCENARIO_LEADER
if "%CHOICE%"=="4" goto SCENARIO_MANAGER
if "%CHOICE%"=="5" goto SCENARIO_ADMIN
if "%CHOICE%"=="6" goto OPEN_MOCKUP_PREVIEW
if "%CHOICE%"=="7" goto VIEW_DOCS
if "%CHOICE%"=="8" goto CLEAN_BUILD
if "%CHOICE%"=="0" goto EXIT_SCRIPT

echo.
echo Lua chon khong hop le. Vui long thu lai.
ping 127.0.0.1 -n 3 >nul
goto MAIN_MENU

:: -------------------------------------------------------------------------------------
:: 1. KHOI DONG HE THONG
:: -------------------------------------------------------------------------------------
:START_SYSTEM
cls
echo ===================================================================================
echo [1/4] Kiem tra moi truong Python Backend...
echo ===================================================================================
set "PYTHON_EXE=%CD%\.venv\Scripts\python.exe"
if exist "%PYTHON_EXE%" goto CHECK_PIP

where py >nul 2>&1
if not errorlevel 1 (
    py -3.12 -V >nul 2>&1
    if not errorlevel 1 (
        echo Dang tao moi truong ao Python .venv voi Python 3.12...
        py -3.12 -m venv .venv
        goto CHECK_PIP
    )
)

where python >nul 2>&1
if errorlevel 1 (
    echo [LOI] Chua cai dat Python hoac chua co Python trong PATH.
    pause
    goto MAIN_MENU
)
echo Dang tao moi truong ao Python .venv...
python -m venv .venv

:CHECK_PIP
"%PYTHON_EXE%" -c "import pip" >nul 2>&1
if errorlevel 1 (
    echo Dang cai dat pip vao .venv...
    "%PYTHON_EXE%" -m ensurepip
)

"%PYTHON_EXE%" -c "import django" >nul 2>&1
if errorlevel 1 (
    echo Dang cai dat thu vien backend tu requirements.txt...
    "%PYTHON_EXE%" -m pip install -r requirements.txt
)

echo [2/4] Kiem tra thu vien Frontend CastraView...
pushd CastraView
call npm ls --depth=0 >nul 2>&1
if errorlevel 1 (
    echo Dang cai dat goi phu thuoc frontend...
    call npm ci
)
popd

echo [3/4] Dong bo Database Migrations...
"%PYTHON_EXE%" manage.py migrate --noinput

echo [4/4] Khoi dong may chu...
start "CastraVision Backend" "%PYTHON_EXE%" manage.py runserver 0.0.0.0:8000
start "CastraVision Frontend" cmd /k "cd /d "%CD%\CastraView" && npm run dev"

powershell -NoProfile -Command "Start-Sleep -Seconds 3"
start "" http://localhost:5173/

echo.
echo ===================================================================================
echo HE THONG DA DUOC KHOI DONG THANH CONG!
echo - Backend : http://localhost:8000/
echo - Frontend: http://localhost:5173/
echo ===================================================================================
echo.
pause
goto MAIN_MENU

:: -------------------------------------------------------------------------------------
:: 2. KICH BAN EMPLOYEE
:: -------------------------------------------------------------------------------------
:SCENARIO_EMPLOYEE
cls
echo ===================================================================================
echo                    KICH BAN 1: NHAN VIEN THUC THI (EMPLOYEE)
echo ===================================================================================
echo  Tai khoan dang nhap:
echo  - Email   : greenstep.employee.20261121@castravision.test
echo  - Mat khau: 2IcO9gR1Pzcd-udCVk1UPGVe_yewZwaA1!
echo  - Nhiem vu: Soan noi dung GreenStep Eco
echo  - Lien ket: De xuat ban nhap (Draft)
echo -----------------------------------------------------------------------------------
echo  TRINH TU THAO TAC VA LOI THOAI THUYET TRINH:
echo  1. Mo Overview hoac My Tasks:
echo     [Loi thoai] "Nhan vien nhin thay cong viec duoc giao trong pham vi doanh nghiep va Team."
echo  2. Mo nhiem vu 'Soan noi dung GreenStep Eco':
echo     [Loi thoai] "Nhiem vu co nguoi giao, chien dich lien quan, thoi han va trang thai thuc hien."
echo  3. Mo de xuat ban nhap lien ket:
echo     [Loi thoai] "Nhan vien di tu nhiem vu den dung noi dung dang lam ma khong phai tim kiem lai."
echo  4. Sua tieu de/noi dung, bam [Luu nhap] roi F5 tai lai trang:
echo     [Loi thoai] "Luu nhap giup nhan vien chinh sua truoc khi gui duyet; du lieu luu tren Supabase."
echo  5. DEMO BRAND SAFETY - Nhap thu cau vi pham:
echo     'Guaranteed results -- hieu qua duoc bao dam.'
echo     Bam [Kiem tra noi dung] ==^> He thong canh bao tu cam / cam ket qua muc.
echo  6. Sua lai bo cam ket va them 'Dieu kien ap dung' ==^> Kiem tra lai dat chuan.
echo  7. Bam [Gui duyet]:
echo     [Loi thoai] "De xuat chuyen trang thai Cho duyet; nhan vien khong the tu phe duyet noi dung."
echo -----------------------------------------------------------------------------------
echo  [1] Copy Email vao Clipboard
echo  [2] Copy Mat khau vao Clipboard
echo  [3] Mo trang dang nhap (http://localhost:5173/)
echo  [4] Quay lai Menu chinh
echo ===================================================================================
set /p "EMP_CHOICE=Chon thao tac (1-4): "
if "%EMP_CHOICE%"=="1" goto COPY_EMP_EMAIL
if "%EMP_CHOICE%"=="2" goto COPY_EMP_PASS
if "%EMP_CHOICE%"=="3" goto OPEN_EMP_BROWSER
goto MAIN_MENU

:COPY_EMP_EMAIL
powershell -NoProfile -Command "Set-Clipboard -Value 'greenstep.employee.20261121@castravision.test'"
echo [DA COPY EMAIL VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_EMPLOYEE

:COPY_EMP_PASS
powershell -NoProfile -Command "Set-Clipboard -Value '2IcO9gR1Pzcd-udCVk1UPGVe_yewZwaA1!'"
echo [DA COPY MAT KHAU VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_EMPLOYEE

:OPEN_EMP_BROWSER
start "" http://localhost:5173/
goto SCENARIO_EMPLOYEE

:: -------------------------------------------------------------------------------------
:: 3. KICH BAN LEADER
:: -------------------------------------------------------------------------------------
:SCENARIO_LEADER
cls
echo ===================================================================================
echo                    KICH BAN 2: TRUONG NHOM DIEU PHOI (LEADER)
echo ===================================================================================
echo  Tai khoan dang nhap:
echo  - Email   : greenstep.leader.20261121@castravision.test
echo  - Mat khau: dpsX68YGi_zzZrFzwDos-LKqlrgNUgaA1!
echo  - Chien dich: Ra mat giay GreenStep Eco -- Demo
echo -----------------------------------------------------------------------------------
echo  TRINH TU THAO TAC VA LOI THOAI THUYET TRINH:
echo  1. Mo Campaigns ==^> Chon 'Ra mat giay GreenStep Eco -- Demo':
echo     [Loi thoai] "Leader dieu phoi chien dich trong cac Team duoc phan cong."
echo  2. Mo nhiem vu cua Employee vua lam:
echo     [Loi thoai] "Leader theo doi ai dang lam, tien do den dau va de xuat nao duoc lien ket."
echo  3. Mo Approvals ==^> Chon de xuat cho duyet:
echo     [Loi thoai] "Noi dung Employee gui len xuat hien trong pham vi xet duyet cua Leader."
echo  4. Chon [Yeu cau chinh sua] va nhap ly do:
echo     [Loi thoai] "Dieu chinh tieu de de lam ro loi ich su dung hang ngay; tranh cam ket chua co can cu."
echo  5. Doi sang Employee sua va gui lai; sau do Leader duyet [Approve].
echo     [Loi thoai] "Day la vong phoi hop chinh: nhan vien thuc hien, Leader phan hoi, nhan vien chinh sua."
echo  * LUU Y: Khong noi 'duyet xong quang cao tu chay len Meta/Google' vi day la duyet noi bo.
echo -----------------------------------------------------------------------------------
echo  [1] Copy Email vao Clipboard
echo  [2] Copy Mat khau vao Clipboard
echo  [3] Mo trang dang nhap (http://localhost:5173/)
echo  [4] Quay lai Menu chinh
echo ===================================================================================
set /p "LDR_CHOICE=Chon thao tac (1-4): "
if "%LDR_CHOICE%"=="1" goto COPY_LDR_EMAIL
if "%LDR_CHOICE%"=="2" goto COPY_LDR_PASS
if "%LDR_CHOICE%"=="3" goto OPEN_LDR_BROWSER
goto MAIN_MENU

:COPY_LDR_EMAIL
powershell -NoProfile -Command "Set-Clipboard -Value 'greenstep.leader.20261121@castravision.test'"
echo [DA COPY EMAIL VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_LEADER

:COPY_LDR_PASS
powershell -NoProfile -Command "Set-Clipboard -Value 'dpsX68YGi_zzZrFzwDos-LKqlrgNUgaA1!'"
echo [DA COPY MAT KHAU VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_LEADER

:OPEN_LDR_BROWSER
start "" http://localhost:5173/
goto SCENARIO_LEADER

:: -------------------------------------------------------------------------------------
:: 4. KICH BAN MARKETING MANAGER
:: -------------------------------------------------------------------------------------
:SCENARIO_MANAGER
cls
echo ===================================================================================
echo              KICH BAN 3: QUAN LY TIEP THI DOANH NGHIEP (MARKETING MANAGER)
echo ===================================================================================
echo  Tai khoan dang nhap:
echo  - Email   : greenstep.manager.20261121@castravision.test
echo  - Mat khau: nB9JCznwpOFqDFOI3Sor5DOciJJ25QaA1!
echo  - Pham vi : Quan ly toan bo doanh nghiep GreenStep Viet Nam
echo -----------------------------------------------------------------------------------
echo  TRINH TU THAO TAC VA LOI THOAI THUYET TRINH:
echo  1. Mo man hinh Members (Thanh vien):
echo     [Loi thoai] "Marketing Manager tiep nhan, moi hoac xet duyet nhan su gia nhap doanh nghiep."
echo  2. Mo cau truc nhom (Team Noi dung va Sang tao):
echo     [Loi thoai] "Nhan su duoc phan Team truoc khi tham gia cong viec thuoc Team do."
echo  3. Quan ly tong the chien dich va nhiem vu toan doanh nghiep.
echo  4. Mo Settings ==^> Ho so doanh nghiep ==^> Cuon toi Brand Safety:
echo     [Loi thoai] "Cac quy tac nhan vien vua su dung duoc cau hinh tai day va luu dung chung theo cong ty."
echo  5. Nhan manh luong gia nhap:
echo     [Loi thoai] "Xac thuc email chi xac nhan tai khoan; nguoi dung phai duoc phan quyen vao Workspace."
echo -----------------------------------------------------------------------------------
echo  [1] Copy Email vao Clipboard
echo  [2] Copy Mat khau vao Clipboard
echo  [3] Mo trang dang nhap (http://localhost:5173/)
echo  [4] Quay lai Menu chinh
echo ===================================================================================
set /p "MGR_CHOICE=Chon thao tac (1-4): "
if "%MGR_CHOICE%"=="1" goto COPY_MGR_EMAIL
if "%MGR_CHOICE%"=="2" goto COPY_MGR_PASS
if "%MGR_CHOICE%"=="3" goto OPEN_MGR_BROWSER
goto MAIN_MENU

:COPY_MGR_EMAIL
powershell -NoProfile -Command "Set-Clipboard -Value 'greenstep.manager.20261121@castravision.test'"
echo [DA COPY EMAIL VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_MANAGER

:COPY_MGR_PASS
powershell -NoProfile -Command "Set-Clipboard -Value 'nB9JCznwpOFqDFOI3Sor5DOciJJ25QaA1!'"
echo [DA COPY MAT KHAU VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_MANAGER

:OPEN_MGR_BROWSER
start "" http://localhost:5173/
goto SCENARIO_MANAGER

:: -------------------------------------------------------------------------------------
:: 5. KICH BAN SYSTEM ADMIN
:: -------------------------------------------------------------------------------------
:SCENARIO_ADMIN
cls
echo ===================================================================================
echo              KICH BAN 4: QUAN TRI NEN TANG SAAS (SYSTEM ADMIN)
echo ===================================================================================
echo  Tai khoan dang nhap:
echo  - Email   : tritran0932523321@gmail.com
echo  - Mat khau: (Dang nhap bang mat khau tai khoan Admin da cap)
echo -----------------------------------------------------------------------------------
echo  TRINH TU THAO TAC VA LOI THOAI THUYET TRINH:
echo  1. Mo Platform Overview / Company Management:
echo     [Loi thoai] "System Admin quan ly cac doanh nghiep: tao cong ty, moi Manager va theo doi trang thai."
echo  2. Chi ra doanh nghiep GreenStep Viet Nam -- Demo o trang thai Active.
echo  3. DIEM NHAN BAO MAT (TENANT ISOLATION):
echo     [Loi thoai] "System Admin quan ly nen tang nhung hoan toan khong the xem hoac sua du lieu chien dich,"
echo     [Loi thoai] "nhiem vu hay noi dung bai viet rieng tu cua bat ky doanh nghiep nao."
echo -----------------------------------------------------------------------------------
echo  [1] Copy Email vao Clipboard
echo  [2] Mo trang dang nhap (http://localhost:5173/)
echo  [3] Quay lai Menu chinh
echo ===================================================================================
set /p "SA_CHOICE=Chon thao tac (1-3): "
if "%SA_CHOICE%"=="1" goto COPY_SA_EMAIL
if "%SA_CHOICE%"=="2" goto OPEN_SA_BROWSER
goto MAIN_MENU

:COPY_SA_EMAIL
powershell -NoProfile -Command "Set-Clipboard -Value 'tritran0932523321@gmail.com'"
echo [DA COPY EMAIL VAO CLIPBOARD]
ping 127.0.0.1 -n 2 >nul
goto SCENARIO_ADMIN

:OPEN_SA_BROWSER
start "" http://localhost:5173/
goto SCENARIO_ADMIN

:: -------------------------------------------------------------------------------------
:: 6. MO MOCKUP PREVIEW
:: -------------------------------------------------------------------------------------
:OPEN_MOCKUP_PREVIEW
cls
echo ===================================================================================
echo           MO NHANH CHE DO MOCKUP PREVIEW (/dashboard-preview)
echo ===================================================================================
echo  - Che do nay chay truc tiep tren Frontend, khong yeu cau ket noi co so du lieu.
echo  - Cung cap san so lieu da kenh: Meta Ads, Google Ads, TikTok Ads.
echo  - Chuyen doi linh hoat giua 3 vai tro: Manager, Leader, Employee chi bang mot click.
echo ===================================================================================
start "" http://localhost:5173/dashboard-preview
echo Dang mo trinh duyet: http://localhost:5173/dashboard-preview
ping 127.0.0.1 -n 3 >nul
goto MAIN_MENU

:: -------------------------------------------------------------------------------------
:: 7. XEM TAI LIEU KICH BAN
:: -------------------------------------------------------------------------------------
:VIEW_DOCS
cls
echo Dang mo tai lieu phan tich kich ban docs\results_kichban.m ...
start notepad "docs\results_kichban.m"
goto MAIN_MENU

:: -------------------------------------------------------------------------------------
:: 8. DON DEP CACHE VA BUILD KIEM TRA
:: -------------------------------------------------------------------------------------
:CLEAN_BUILD
cls
echo ===================================================================================
echo Dang chay kiem tra Oxlint va Vite Build...
echo ===================================================================================
pushd CastraView
call npm run lint
if errorlevel 1 (
    echo [CANH BAO] Lint phat hien loi.
) else (
    echo [THANH CONG] Oxlint kiem tra 0 loi.
)
echo.
call npm run build
if errorlevel 1 (
    echo [LOI] Build frontend that bai.
) else (
    echo [THANH CONG] Vite build thanh cong 100%%.
)
popd
echo.
pause
goto MAIN_MENU

:EXIT_SCRIPT
echo.
echo Tam biet! Chuc buoi demo CastraVision thanh cong ruc ro!
exit /b 0
