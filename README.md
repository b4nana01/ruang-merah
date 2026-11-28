# Ruang Merah

Ruang Merah adalah diari bersama. Pengunjung bisa menerbitkan catatan dengan nama samaran, memberi suka, dan membalas catatan atau balasan orang lain.

## Perancangan

- **Beranda** menampilkan catatan terbuka, filter suasana, urutan terbaru atau populer, dan percakapan yang dibuka lewat dialog.
- **Tulis** memilih suasana, mengisi judul dan isi, lalu menerbitkan catatan anonim.
- **Profil** menampilkan nama samaran dan daftar catatan yang dibuat dari browser itu.
- Palet burgundi, mawar, dan putih hangat dipadukan dengan Instrument Serif dan DM Sans. Ilustrasi surat dibuat dengan CSS. Motion menghidupkan transisi masuk, sementara Anime.js memberi umpan balik pada tombol suka. Animasi mengikuti preferensi pengurangan gerak.

## Jalankan secara lokal

Dengan Node.js 24 atau lebih baru:

```sh
node deploy/build.mjs
node deploy/preview.mjs
```

Buka http://localhost:4173. Dua profil browser di alamat yang sama dapat saling berinteraksi. Preview memakai SQLite dalam memori. Atur `DIARY_DB=ruang-merah.sqlite` saat menjalankan preview untuk mempertahankan data antar-restart.

Folder `Syiefa_Final Project` berisi HTML semantik, CSS responsif, dan JavaScript DOM. Jika folder disajikan melalui hosting statis, website berjalan dalam mode demo. Data demo tersimpan di browser masing-masing. Build Worker menggunakan API dan database D1 untuk menyimpan catatan bersama. Catatan contoh dibuat untuk mengisi demo.

Proyek individu Study Club Web Basic · Syiefa
