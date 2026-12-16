# Pocko — Mindful Spending & Habit-Driven Personal Finance

> **"See what's left, not what's gone."**

Pocko is a calm, habit-driven personal finance web application designed to replace banking anxiety with daily clarity. Built with a **Single-Codebase Dual-View Adaptive Architecture**, Pocko transforms seamlessly between a precision mobile-first companion (`< 768px`) and a spacious Bento Dashboard (`>= 1024px`) for desktop productivity.

---

## Fitur

- **Home** menampilkan total dan grafik Senin–Minggu (WIB). Pembayaran dari Upcoming Bills dan kategori Installments dikecualikan dari pengeluaran harian, namun tetap masuk ke riwayat Money. Rentang khusus di atas 7 hari dikelompokkan per minggu, lalu per bulan bila melebihi 56 hari. **Review** menampilkan pengeluaran yang menunggu review.
- **Money** berisi akun, e-wallet, transfer, tagihan, langganan, riwayat transaksi, dan Spending Breakdown mingguan atau bulanan.
- **Budget bulanan** menghitung pemakaian kategori untuk setiap siklus tanggal 16 sampai 15. Batas kategori diteruskan ke siklus berikutnya.
- **Upcoming Bills** mengelompokkan tagihan per bulan jatuh tempo.
- **Challenges** menyediakan Saving Coffee dan Saving Lunch dengan pencatatan harian terpisah. Ketuk checkpoint untuk memperbaiki status atau membatalkan catatan terakhir.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | React 19 + TypeScript + Vite |
| Styling | Tailwind CSS v4 + CSS Design Tokens |
| Animations & Gestures | Framer Motion (`drag`, `AnimatePresence`, layout transitions) |
| Icons | Lucide React + custom organic SVG illustrations |
| Charts | Recharts (Hourly Bars, Donut Breakdown, AI Projection Bars) + custom crisp SVG gauges |
| State Management | Zustand (centralized reactive store with computed selectors) |

---

## Project Structure

```text
pocko/
├── README.md
├── RULES.md
├── PLAN.md
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── index.css                  # Design tokens, typography, theme variables
    ├── App.tsx                    # Adaptive shell (Mobile View, Desktop Bento)
    ├── types/
    │   └── pocko.ts               # Strict TypeScript domain models
    ├── data/
    │   └── emptyWorkspace.ts      # Defaults before first setup
    ├── store/
    │   └── usePockoStore.ts       # Centralized Zustand state & business actions
    ├── components/
    │   ├── shared/
    │   │   ├── ScenicBackdrop.tsx # Organic meadow (Light) & midnight forest (Dark) SVG art
    │   │   ├── PockoLogo.tsx
    │   │   └── BottomNav.tsx      # 4-tab floating mobile pill navigation
    │   ├── home/
    │   │   ├── HomeView.tsx       # Mobile Home & Bento Spend Card
    │   │   └── SpendChart.tsx
    │   ├── money/
    │   │   ├── MoneyView.tsx      # Accounts, Safe-to-Spend, Shortcuts, Coming Up
    │   │   └── SpendingBreakdown.tsx # Interactive Week/Month Donut & Categories
    │   ├── review/
    │   │   └── ReviewDeckView.tsx # Swipeable Mindful Spend Review Deck
    │   ├── challenges/
    │   │   └── ChallengesView.tsx # Coffee and lunch checkpoints
    │   ├── assistant/
    │   │   └── AiAssistantPanel.tsx # Chat simulator and savings estimates
    │   └── desktop/
    │       ├── DesktopSidebar.tsx
    │       └── DesktopBentoDashboard.tsx
```

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Type-check and build for production
npm run build
```

## Pasang di Home Screen

Buka Pocko dari alamat HTTPS yang sudah dideploy. Di Safari iPhone, pilih **Share → Add to Home Screen** dan aktifkan **Open as Web App** jika tersedia. Di Chrome Android, pilih **Install app** dari menu browser. Jika ikon lama berupa pintasan browser, hapus pintasan tersebut dan pasang ulang dari situs terbaru.

## Setup Supabase untuk akses pribadi

1. Di **Authentication → Users**, buat satu akun menggunakan email dan kata sandi yang hanya kamu ketahui. Konfirmasi emailnya. Di pengaturan Auth, matikan **Allow new users to sign up** dan **Allow anonymous sign-ins**.
2. Salin **User UID** dari **Authentication → Users**. Buka [private-money-migration.sql](supabase/private-money-migration.sql), ganti `GANTI_DENGAN_USER_UID_SUPABASE` dengan UID itu, lalu jalankan seluruh file di **SQL Editor** pada proyek yang sama. Migrasi memasangkan pemilik ke `pocko-main`, menutup akses publik ke tabel Pocko dan view ringkasan, serta menambahkan dukungan simpan tagihan dan pengaturan target. Untuk database baru, jalankan `supabase/schema.sql` sebelum migrasi. Skema dasar hanya menyiapkan workspace kosong.
3. Isi `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, dan `VITE_POCKO_OWNER_EMAIL` di environment hosting. Gunakan publishable key khusus browser. Aplikasi memakai email ini untuk meneruskan login `rinta` ke Supabase. Nilai email ikut masuk ke build web.
4. Deploy ulang setelah environment terpasang. Buka jendela incognito dan masuk dengan nama pengguna `rinta` serta kata sandi yang dibuat di Supabase.

Vite dalam mode pengembangan bisa memulai workspace kosong di penyimpanan browser ketika kedua variabel Supabase kosong. Build produksi selalu meminta konfigurasi dan login Supabase.

### Transfer antar akun dan riwayat pengeluaran

Jalankan [account-transfers-migration.sql](supabase/account-transfers-migration.sql) di SQL Editor setelah migrasi akses pribadi. Di **Money → View all accounts → Add account**, pilih **E-wallet** untuk menambah akun seperti GoPay. **Money → View all accounts → Transfer** mencatat perpindahan saldo antar akun Pocko. Total saldo, anggaran pengeluaran, dan Review tidak berubah saat transfer dicatat. Top-up di bank atau e-wallet tetap dilakukan lewat layanan masing-masing.

Buka **Money → Transaction history** untuk melihat transaksi yang sudah maupun yang belum direview. Pilih akun untuk melihat pengeluarannya atau cari berdasarkan merchant dan kategori. Pemasukan dan transfer tampil di halaman yang sama.

### Koreksi riwayat

Jalankan [history-corrections-migration.sql](supabase/history-corrections-migration.sql) setelah migrasi transfer. Di **Transaction history**, geser baris ke kiri atau ketuk ikon tiga titik untuk mengedit atau menghapus. Koreksi pengeluaran yang dicatat setelah migrasi menyesuaikan debit akun dan anggarannya. Koreksi pengeluaran lama mengubah catatannya karena nominal debit awal tidak tersimpan. Transfer hanya bisa dibatalkan atau dikoreksi jika saldo yang diperlukan masih tersedia.

### Siklus gajian, budget, dan Saving Bekal

Jalankan [monthly-budgets-migration.sql](supabase/monthly-budgets-migration.sql) di Supabase setelah migrasi akses pribadi, lalu [scheduled-bills-and-budget-rollover-migration.sql](supabase/scheduled-bills-and-budget-rollover-migration.sql). Halaman **Money → Monthly budget** menampilkan total, pemakaian, dan sisa budget per siklus. Siklus memakai waktu Jakarta dan berjalan dari tanggal 16 sampai 15. Batas kategori diteruskan ke siklus berikutnya selama belum diubah atau dihentikan. Pemakaian dihitung dari transaksi kategori itu pada siklus yang dipilih.

Di **Money**, kartu **Upcoming Bills** menampilkan total yang belum dibayar untuk bulan kalender saat ini (WIB). Buka kartu untuk melihat **Total outstanding** (jumlah seluruh tagihan yang belum dibayar, termasuk tanpa tanggal) dan total tiap bulan, lalu ketuk bulan untuk membuka rincian. Tagihan lama tanpa tanggal dikelompokkan di **No due date** dan bisa diedit dengan menggeser baris ke kiri.

Di **Challenges**, pilih Saving Coffee atau Saving Lunch. Penghematan tidak mengubah saldo rekening.

Pengingat bekal aktif setiap hari pukul **06.00 WIB** saat Pocko terbuka. Gunakan **Settings → Notifications** untuk mengubah jam, menonaktifkan pengingat, atau mengizinkan notifikasi sistem. Ketuk pengingat untuk membuka tantangannya.

Home dan Spending Breakdown mengambil angka dari riwayat pengeluaran. Pengeluaran lama tanpa tanggal absolut memakai tanggal pencatatan serta penanda hari yang tersedia. Data Supabase yang sudah ada dipertahankan.

### Pemasukan dan gaji otomatis

Jalankan [income-and-salary-migration.sql](supabase/income-and-salary-migration.sql) di SQL Editor setelah migrasi akses pribadi. Di **Money → Income**, pilih akun, nama, nominal, dan tanggal diterima. Menyimpan catatan menambah saldo akun dan membuat entri di **Transaction history**.

Untuk gaji otomatis, jalankan [salary-split-migration.sql](supabase/salary-split-migration.sql), lalu [enable-salary-cron.sql](supabase/enable-salary-cron.sql) jika jadwal belum terpasang. Di **Settings → Automatic salary**, pilih rekening utama dan rekening savings. Setiap tanggal 16 WIB, Rp2.999.000 masuk ke rekening utama dan Rp3.000.000 masuk ke savings sebagai dua catatan pemasukan Pocko. Ikon uang kertas dan celengan menandai kedua akun tersebut di Money.

### Otomasi tagihan dan koreksi riwayat

Setelah migrasi akses pribadi, transfer, koreksi riwayat, budget bulanan, tanggal tagihan, dan pemasukan, jalankan [money-automation.sql](supabase/money-automation.sql) sekali di SQL Editor. Periksa dulu tagihan lama di **Money → Upcoming Bills**.

Pocko mengecek tagihan setiap lima menit melalui pg_cron dan saat aplikasi dibuka. Tagihan jatuh tempo atau lewat tempo dengan akun yang dipilih akan mengurangi saldo Pocko dan masuk ke riwayat pengeluaran. Jika saldo kurang, tagihan ditunda hingga saldo cukup. Pembayaran bank atau e-wallet tetap dilakukan sendiri.

Migrasi ini juga mengaktifkan edit tagihan, koreksi checkpoint, dan koreksi pemasukan manual. Gaji otomatis hanya bisa dibaca di riwayat. Fitur pembulatan Rp5.000 dinonaktifkan dan catatan target lama tetap tersimpan.

### Pelunasan lebih awal

Setelah migrasi otomasi tagihan, jalankan [pay-bills-early.sql](supabase/pay-bills-early.sql) sekali di SQL Editor. **Pay early** langsung mencatat pelunasan satu tagihan dari akun yang tertera. Untuk beberapa tagihan yang semuanya belum jatuh tempo, **Pay all early** menampilkan rincian potongan per akun sebelum konfirmasi. Saldo harus cukup untuk seluruh pembayaran. Pelunasan masuk ke riwayat pengeluaran hari ini, menghapus tagihan dari jadwal, dan tidak mengirim uang ke penyedia layanan.

### Reset kata sandi

Atur **Authentication → URL Configuration → Site URL** ke alamat web Pocko. Deploy versi terbaru yang menangani tautan pemulihan. Dari **Authentication → Users**, pilih akun pemilik dan kirim email pemulihan kata sandi. Buka tautan di email untuk mengisi kata sandi baru di Pocko. Akun yang sama tetap terhubung ke workspace.
