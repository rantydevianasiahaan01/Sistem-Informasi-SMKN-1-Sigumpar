/**
 * Label pilihan mapel di dropdown. Satu mapel bisa tercatat lebih dari sekali
 * di kelas yang sama bila diampu beberapa guru; agar pilihannya bisa
 * dibedakan, nama guru ditambahkan hanya untuk nama yang muncul lebih dari
 * sekali di daftar.
 */
const namaMapel = (m) =>
  m.nama_mapel || m.mata_pelajaran || m.nama || `Mapel ${m.mapel_id || m.id}`;

export const labelMapel = (m, daftar = []) => {
  const nama = namaMapel(m);
  const kunci = String(nama).trim().toLowerCase();
  const kembar =
    daftar.filter((x) => String(namaMapel(x)).trim().toLowerCase() === kunci)
      .length > 1;
  const guru = String(m.guru_mapel_nama || "").trim();
  return kembar && guru ? `${nama} — ${guru}` : nama;
};
