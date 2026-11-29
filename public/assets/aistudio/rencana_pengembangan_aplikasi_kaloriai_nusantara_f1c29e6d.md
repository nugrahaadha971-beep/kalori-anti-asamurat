# Rencana Pengembangan Aplikasi: **KaloriNusantara AI** 🍛🤖

## 1. Ringkasan Eksekutif (Executive Summary)

**KaloriNusantara AI** adalah aplikasi seluler *native* (Android `.apk`/`.aab` & iOS `.ipa`) penghitung kalori dan pelacak nutrisi harian yang dirancang khusus untuk masyarakat Indonesia. Aplikasi ini dapat diunduh dan dipasang langsung di HP sebagai aplikasi mandiri tanpa bergantung pada browser.

Berbeda dengan aplikasi pelacak kalori global yang sering kali tidak memiliki data akurat untuk masakan lokal (seperti Nasi Padang, Soto Betawi, atau lauk warteg), aplikasi ini memanfaatkan kecerdasan buatan (*Multimodal AI* / *Computer Vision* & *NLP*) untuk mengenali foto makanan, memecah komposisi bahan dalam satu piring (*deconstruction*), dan menghitung estimasi kalori serta makronutrisi secara akurat berdasarkan porsi khas Indonesia (centong, potong, sendok sayur).

## 2. Masalah & Solusi (Problem & Solution)

### Masalah:

1. **Database Makanan Lokal Terbatas:** Aplikasi luar negeri sering kali hanya memiliki entri umum seperti *"Fried Rice"* tanpa membedakan Nasi Goreng Kampung, Nasi Goreng Kambing, atau Nasi Goreng *seafood* dengan kerupuk dan telur ceplok.
2. **Kompleksitas Makanan Campur:** Makanan Indonesia (misal: Nasi Rames/Warteg, Gado-gado, Seblak) terdiri dari berbagai komponen dalam satu wadah yang sulit dicatat satu per satu secara manual.
3. **Satuan Porsi yang Tidak Familiar:** Pengguna di Indonesia lebih terbiasa dengan satuan *"1 centong nasi"*, *"1 potong dada ayam goreng"*, atau *"1 mangkuk kecil sayur asem"* dibandingkan satuan gram (*gr*) atau ons (*oz*).
4. **Keterbatasan Akses & Ketergantungan Internet:** Aplikasi berbasis web/browser sering kali terasa lambat, datanya rentan terhapus saat *cache* dibersihkan, dan sulit mencatat makanan ketika sinyal sedang buruk.

### Solusi:

1. **Native Mobile App (Offline-First):** Aplikasi terinstal langsung di HP dengan penyimpanan lokal permanen untuk database makanan Indonesia, sehingga pencatatan manual dan melihat riwayat nutrisi tetap berjalan lancar tanpa internet.
2. **AI Food Scanner & Deconstructor:** Pengguna cukup memotret piring makanannya menggunakan kamera *native* HP. AI akan mendeteksi setiap lauk yang ada di piring (misal: Nasi Putih, Ayam Bakar, Sambal Terasi, Lalapan, Tahu Goreng) dan mengestimasi ukurannya.
3. **Smart Text/Voice Logging (NLP):** Pengguna bisa mengetik atau mendiktekan dengan bahasa sehari-hari, *"Tadi pagi sarapan bubur ayam komplit tanpa kacang dan sate usus 2 tusuk"*, dan AI akan otomatis mengonversinya menjadi daftar nutrisi.
4. **Database Nutrisi Lokal Terkurasi:** Mengintegrasikan Data Komposisi Pangan Indonesia (DKPI/TKPI) dari Kemenkes RI yang diperkaya dengan data masakan rumahan dan jajanan populer.

## 3. Target Pengguna (Target Audience)

* **Pekerja Kantoran & Mahasiswa (Usia 18–35 tahun):** Sering makan di luar (warteg, nasi padang, pesan antar *online*) dan butuh pencatatan cepat tanpa ribet menimbang makanan.
* **Pejuang Diet & Kebugaran (Fitness Enthusiasts):** Membutuhkan pelacakan makronutrisi (Protein, Karbohidrat, Lemak) yang akurat untuk *bulking* atau *cutting* menggunakan makanan lokal yang terjangkau.
* **Penderita Kondisi Medis Tertentu:** Seperti penderita diabetes atau hipertensi yang perlu memantau asupan gula, karbohidrat, dan natrium (garam) pada masakan Indonesia yang kaya bumbu.

## 4. Fitur Utama (Core Features)

### A. Fase 1: Minimum Viable Product (MVP)

1. **Onboarding & Kalkulator TDEE (Total Daily Energy Expenditure):**
   * Menghitung kebutuhan kalori harian berdasarkan usia, jenis kelamin, berat badan, tinggi badan, tingkat aktivitas, dan tujuan (turun berat badan, jaga berat badan, naik massa otot).
2. **AI Snap & Detect (Pengenalan Foto Makanan):**
   * Mengambil foto makanan langsung melalui kamera HP -> Kompresi gambar otomatis -> AI mengidentifikasi daftar lauk -> Pengguna dapat mengedit/menyesuaikan porsi sebelum disimpan.
3. **AI Chat / Text Logger:**
   * Input makanan menggunakan bahasa Indonesia natural (mendukung bahasa gaul/singkatan umum seperti *"nasgor"*, *"ayam geprek lvl 3"*).
4. **Database Makanan Indonesia & Porsi Lokal (Offline-Ready):**
   * Pencarian manual super cepat secara *offline* dengan satuan lokal (potong, centong, mangkuk, tusuk, bungkus, sendok makan).
5. **Pengaturan API Key Mandiri (BYOK) & Cloud Sync Opsional:**
   * Mendukung skema *Bring Your Own Key* (pengguna dapat memasukkan kunci Gemini API pribadi dengan aman di penyimpanan lokal terenkripsi) maupun mode akun terkelola.
6. **Dashboard Harian & Notifikasi Lokal:**
   * Ringkasan sisa kalori harian, grafik lingkaran makronutrisi (Karbohidrat, Protein, Lemak), pelacak konsumsi air putih, dan notifikasi pengingat jadwal makan langsung di bilah sistem HP.

### B. Fase 2: Pengembangan Lanjutan (Post-MVP)

1. **AI Resep & Rekomendasi Lauk:**
   * *"Sisa kalori malam ini tinggal 400 kkal, enaknya makan apa di warteg?"* -> AI memberikan rekomendasi kombinasi lauk yang pas.
2. **Barcode Scanner Kemasan Lokal:**
   * Memindai *barcode* camilan, minuman kemasan, atau bumbu instan yang beredar di minimarket Indonesia (Indomaret/Alfamart) menggunakan kamera *native*.
3. **Analisis Mikronutrisi & Peringatan Kesehatan:**
   * Peringatan jika konsumsi natrium (garam) dari makanan bersantan/asin atau gula dari minuman kekinian (*boba*, kopi susu gula aren) melebihi batas harian.
4. **Integrasi Wearable & Kesehatan:**
   * Sinkronisasi langkah dan kalori terbakar dari Google Health Connect / Apple Health.

## 5. Arsitektur Mobile Native, AI & Strategi Data

### 1. Arsitektur Distribusi Mobile (Capacitor Wrapper)
* **Format Rilis:** Android Package (`.apk` untuk instalasi langsung/sideloading, `.aab` untuk Google Play Store) dan `.ipa` (iOS).
* **Perilaku Aplikasi:** Berjalan sebagai aplikasi *standalone native* (ikon terpasang di *app drawer*, tampilan layar penuh tanpa *address bar* browser, serta mendukung navigasi *gesture* bawaan Android/iOS).
* **Integrasi Hardware via Capacitor Plugins:**
  * `@capacitor/camera`: Akses instan kamera HP untuk memotret makanan dengan kompresi otomatis (maks. $800\text{px}$) sebelum dikirim ke API.
  * `@capacitor/local-notifications`: Penjadwalan alarm pengingat makan dan *timer* puasa (*Intermittent Fasting*) secara lokal tanpa bergantung pada *web push* browser.
  * `@capacitor/preferences`: Penyimpanan kredensial dan *API Key* secara aman di level perangkat.

### 2. Alur Kerja Pemrosesan AI (AI Pipeline)
* **Input Gambar / Teks:** Gambar terkompresi atau deskripsi teks dikirim ke *Multimodal Large Language Model* (**Google Gemini 2.5 Flash**) dengan *System Prompt* khusus kuliner Indonesia.
* **Prompt Engineering & Structured Output:**
  * AI diinstruksikan untuk mengembalikan format JSON terstruktur yang berisi: `nama_item`, `estimasi_porsi_lokal`, `estimasi_gram`, `kalori`, `protein`, `karbohidrat`, `lemak`, dan `tingkat_keyakinan (confidence_score)`.
* **Validasi dengan Database Lokal (RAG / Local Lookup):**
  * Hasil deteksi nama makanan dari AI dicocokkan dengan database nutrisi TKPI/DKPI yang tertanam di HP untuk memastikan angka kalori tidak berhalusinasi dan tetap konsisten.

### 3. Alur Build Otomatis (Cloud CI/CD tanpa PC)
Seluruh proses kompilasi aplikasi Android dilakukan di server *cloud* sehingga pengembangan dapat dilakukan sepenuhnya dari perangkat mobile/tablet atau browser:
1. Kode sumber (React + TypeScript + Vite + Capacitor) di-*push* ke repositori GitHub.
2. **GitHub Actions** mengeksekusi *workflow* otomatis di runner Ubuntu:
   * `npm run build` (kompilasi aset aplikasi).
   * `npx cap sync android` (sinkronisasi kode ke proyek Android *native*).
   * `./gradlew assembleDebug` (mengompilasi paket instalasi Android).
3. File `app-debug.apk` otomatis tersedia di halaman *Artifacts / Releases* GitHub dan siap diunduh serta dipasang langsung di HP.

## 6. Rekomendasi Tech Stack

| Komponen | Teknologi yang Disarankan | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Core UI & Logic** | **React + TypeScript + Tailwind CSS (Vite)** | Cepat dikembangkan, ekosistem luas, ringan, dan kompatibel penuh dengan alat bantu AI *coding*. |
| **Mobile Native Wrapper** | **Capacitor (by Ionic)** | Membungkus aplikasi web menjadi aplikasi Android/iOS *native* murni dengan akses penuh ke kamera, notifikasi, dan sistem file HP. |
| **Database Lokal (Offline)** | **IndexedDB (Dexie.js) / SQLite** | Menyimpan ribuan data TKPI Kemenkes dan log kalori harian secara permanen di penyimpanan internal HP (*offline-first*). |
| **Cloud Build & CI/CD** | **GitHub Actions** | Mengotomatiskan kompilasi file `.apk` di *cloud* secara gratis tanpa memerlukan PC/laptop dengan Android Studio. |
| **AI Vision & NLP** | **Google Gemini API** (Gemini 2.5 Flash) | Latensi sangat rendah, biaya token efisien untuk pemrosesan gambar & teks, serta pemahaman konteks kuliner Indonesia yang sangat akurat. |
| **Backend & Sync (Opsional)** | **Supabase / Cloudflare Workers** | Bertindak sebagai *API Proxy* aman (jika menggunakan kunci terpusat) serta *cloud backup* riwayat pengguna lintas perangkat. |

## 7. Desain UI/UX & Pengalaman Pengguna

* **Prinsip "3-Tap Logging":** Pengguna harus bisa mencatat makanannya maksimal dalam 3 ketukan (Buka Aplikasi dari Home Screen -> Tekan Tombol Kamera -> Konfirmasi & Simpan).
* **Antarmuka Native-Feel:** Menggunakan *bottom navigation bar* yang ergonomis untuk ibu jari, transisi halaman yang mulus, serta dukungan *Safe Area Insets* agar tidak tertutup *notch* atau *status bar* HP.
* **Visualisasi Ramah & Tidak Menghakimi:** Gunakan warna-warna segar (hijau alpukat, oranye jeruk, putih bersih). Hindari warna merah menyala yang membuat pengguna stres jika sesekali melewati batas kalori (gunakan indikator kuning/lembut sebagai pengingat).
* **Koreksi Mudah (Interactive List):** Jika AI mendeteksi *"Ayam Goreng Paha Bawah"* padahal itu *"Paha Atas"*, pengguna cukup mengetuk item tersebut dan memilih opsi alternatif dari *dropdown* lokal yang muncul.

## 8. Roadmap Pengembangan (Estimasi 16 Minggu)

### Bulan 1: Riset, Desain & Fondasi Mobile Offline (Minggu 1–4)
* [ ] Kurasi dan pembersihan dataset makanan Indonesia dari TKPI Kemenkes + jajanan populer (target awal: 1.500+ item dalam format JSON terkompresi untuk *seeding* database lokal).
* [ ] Desain UI/UX *mobile-first* (mendukung *gesture* dan *safe area* layar HP).
* [ ] *Setup* proyek React + Vite + Capacitor, konfigurasi penyimpanan lokal Dexie.js/SQLite, serta skrip *workflow* GitHub Actions untuk *auto-build* `.apk`.

### Bulan 2: Pengembangan Inti & Integrasi AI (Minggu 5–8)
* [ ] Pengembangan fitur kalkulator TDEE, pengaturan BYOK, dan *Dashboard* harian.
* [ ] Integrasi plugin `@capacitor/camera` dan API Multimodal Gemini untuk fitur foto makanan (*Snap & Detect*).
* [ ] Pengembangan fitur *Text Logging* dan *Prompt Engineering* untuk akurasi porsi lokal.

### Bulan 3: Fitur Native, Penyempurnaan & Pengujian (Minggu 9–12)
* [ ] Implementasi fitur edit komposisi piring, riwayat makanan favorit, dan `@capacitor/local-notifications` untuk pengingat jadwal makan.
* [ ] Pengujian akurasi AI dengan 100+ sampel foto makanan Indonesia nyata (Warteg, Padang, Angkringan, Masakan Rumah).
* [ ] Pengujian instalasi `.apk` di berbagai ukuran layar HP Android serta optimasi kompresi gambar agar hemat kuota dan token.

### Bulan 4: Beta Testing & Peluncuran (Minggu 13–16)
* [ ] Distribusi file `.apk` untuk *Closed Beta Testing* dengan 50–100 pengguna awal guna mengumpulkan *feedback* akurasi dan performa HP.
* [ ] Perbaikan *bug* dan penyesuaian *prompt* AI berdasarkan laporan pengguna.
* [ ] Kompilasi `.aab` (Android App Bundle) & `.ipa` untuk rilis resmi ke Google Play Store dan Apple App Store.

## 9. Strategi Monetisasi & Keamanan API

1. **Opsi BYOK (Gratis / Mandiri):**
   * Pengguna dapat memasukkan Gemini API Key milik mereka sendiri di menu Pengaturan untuk menikmati pemindaian AI tanpa batasan kuota dari aplikasi.
2. **Freemium Model (Kunci Terkelola via Proxy):**
   * Pencatatan manual *offline* tanpa batas secara gratis selamanya.
   * Kuota gratis **3x AI Scan / AI Text Log per hari** menggunakan server *proxy* aplikasi.
3. **KaloriNusantara Pro (Langganan Bulanan / Tahunan):**
   * *Unlimited* AI Food Scan & AI Chat Logger tanpa perlu mengatur API Key sendiri.
   * Analisis mikronutrisi mendalam (Gula, Garam, Lemak Jenuh, Serat) & rekomendasi menu warteg/harian otomatis.
   * *Cloud Backup* otomatis dan ekspor laporan nutrisi ke PDF.

## 10. Tantangan & Mitigasi Risiko

* **Tantangan 1: Makanan berkuah atau tertutup bumbu (misal: Rendang, Opor, Seblak) sulit ditebak isinya dari foto.**
  * *Mitigasi:* AI dirancang untuk menanyakan klarifikasi singkat jika tingkat keyakinan (*confidence score*) rendah, misal: *"Terdeteksi kuah santan kental, apakah isinya daging sapi atau ayam?"*
* **Tantangan 2: Minyak tersembunyi pada masakan Indonesia (gorengan, tumisan).**
  * *Mitigasi:* Menambahkan opsi tingkat minyak pada setiap item makanan yang digoreng/ditumis (misal: *Ditiriskan/Air Fryer*, *Standar*, *Berminyak*) yang secara otomatis menyesuaikan estimasi kalori lemak.
* **Tantangan 3: Keamanan API Key di dalam file `.apk` yang didistribusikan.**
  * *Mitigasi:* Tidak pernah menanamkan *master API key* di dalam kode aplikasi (*hardcoded*). Gunakan penyimpanan lokal perangkat untuk mode BYOK, atau rute permintaan melalui *Cloudflare Workers Proxy* dengan pembatasan laju (*rate limiting*) untuk pengguna gratis/Pro.