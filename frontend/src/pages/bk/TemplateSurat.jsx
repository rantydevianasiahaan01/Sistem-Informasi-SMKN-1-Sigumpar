import { forwardRef } from "react";
import logo from "../../assets/logo.jpeg";
import { hariTanggal, labelHubungan, labelKategori, tanggalPanjang } from "./konstanta";

/**
 * Isi surat BK dari template (K-11). Hanya memakai style inline supaya hasil
 * cetak sama dengan pratinjau. Data dari GET /api/student/bk/surat/pratinjau
 * (ditambah nomor_surat dan tanggal_surat).
 */
const huruf = { fontFamily: "'Times New Roman', Times, serif", color: "#111" };
const baris = { display: "flex", gap: 8, margin: "2px 0" };
const kunci = { width: 110, flexShrink: 0 };

function KopSurat() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, borderBottom: "3px solid #111", paddingBottom: 8 }}>
      <img src={logo} alt="" style={{ width: 64, height: 64, objectFit: "contain" }} />
      <div style={{ flex: 1, textAlign: "center", lineHeight: 1.25 }}>
        <div style={{ fontSize: 13 }}>PEMERINTAH PROVINSI SUMATERA UTARA</div>
        <div style={{ fontSize: 13 }}>DINAS PENDIDIKAN</div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>SMK NEGERI 1 SIGUMPAR</div>
        <div style={{ fontSize: 10 }}>Jalan Dusun Dolok Nabolon Desa Marsangap Kecamatan Sigumpar</div>
        <div style={{ fontSize: 10 }}>Email: smkn1sigumpar@yahoo.co.id</div>
      </div>
      <div style={{ width: 64 }} />
    </div>
  );
}

function TandaTangan({ daftar }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 28, textAlign: "center" }}>
      {daftar.map((p, i) => (
        <div key={i} style={{ width: `${Math.floor(96 / daftar.length)}%` }}>
          <div>{p.atas || "\u00a0"}</div>
          <div>{p.jabatan},</div>
          <div style={{ height: 56 }} />
          <div style={{ fontWeight: 700, textDecoration: "underline" }}>{p.nama}</div>
          {p.nip !== false && <div>NIP. {p.nip || "............................"}</div>}
        </div>
      ))}
    </div>
  );
}

function IsiPemanggilan({ data }) {
  const c = data.catatan || {};
  const ortu = data.orang_tua;
  const sapaan = ortu ? `${ortu.hubungan === "ayah" ? "Bapak" : ortu.hubungan === "ibu" ? "Ibu" : "Bapak/Ibu"} ${ortu.nama}` : "Bapak/Ibu";
  return (
    <>
      <div style={{ ...baris }}>
        <span style={kunci}>Nomor</span>: {data.nomor_surat || "...................."}
      </div>
      <div style={{ ...baris }}>
        <span style={kunci}>Lampiran</span>: –
      </div>
      <div style={{ ...baris }}>
        <span style={kunci}>Perihal</span>: <b>Panggilan Orang Tua/Wali Siswa</b>
      </div>
      <div style={{ marginTop: 16 }}>
        <div>Kepada Yth.</div>
        <div>{sapaan}</div>
        <div>Orang Tua/Wali dari {data.siswa?.nama_lengkap}</div>
        <div>di Tempat</div>
      </div>
      <p style={{ marginTop: 16 }}>Dengan hormat,</p>
      <p style={{ textAlign: "justify" }}>
        Sehubungan dengan perkembangan putra/putri Bapak/Ibu, {data.siswa?.nama_lengkap} (Kelas{" "}
        {data.siswa?.nama_kelas || "–"}, NISN {data.siswa?.nisn || "–"}), kami mengharapkan kehadiran Bapak/Ibu di
        sekolah pada:
      </p>
      <div style={{ marginLeft: 24 }}>
        <div style={baris}>
          <span style={kunci}>Hari/Tanggal</span>: {hariTanggal(c.tanggal_panggilan)}
        </div>
        <div style={baris}>
          <span style={kunci}>Pukul</span>: {c.jam ? `${c.jam.replace(":", ".")} WIB s.d. selesai` : "–"}
        </div>
        <div style={baris}>
          <span style={kunci}>Tempat</span>: {c.tempat ? `${c.tempat} SMK Negeri 1 Sigumpar` : "SMK Negeri 1 Sigumpar"}
        </div>
        <div style={baris}>
          <span style={kunci}>Keperluan</span>: Pembicaraan terkait {labelKategori(c.kategori).toLowerCase()} siswa
        </div>
      </div>
      <p style={{ marginTop: 12, textAlign: "justify" }}>
        Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.
      </p>
      <TandaTangan
        daftar={[
          { atas: "Mengetahui,", jabatan: "Kepala Sekolah", nama: data.kepala_sekolah?.nama || "[Nama Kepala Sekolah]", nip: data.kepala_sekolah?.nip },
          { atas: "", jabatan: data.penandatangan?.jabatan || "Guru BK", nama: data.penandatangan?.nama || "[Nama Guru BK]", nip: data.penandatangan?.nip },
        ]}
      />
    </>
  );
}

function IsiPengembalian({ data }) {
  const c = data.catatan || {};
  const ortu = data.orang_tua;
  const sementara = c.jenis === "sementara";
  return (
    <>
      <div style={baris}>
        <span style={kunci}>Nomor</span>: {data.nomor_surat || "...................."}
      </div>
      <div style={baris}>
        <span style={kunci}>Lampiran</span>: 1 (satu) berkas
      </div>
      <div style={baris}>
        <span style={kunci}>Perihal</span>: Pengembalian Siswa kepada Orang Tua/Wali
      </div>
      <div style={{ marginTop: 16 }}>
        <div>Kepada Yth.</div>
        <div style={{ fontWeight: 700 }}>
          Bapak/Ibu {ortu ? `${ortu.nama} (${labelHubungan(ortu.hubungan)})` : "Orang Tua/Wali"} dari {data.siswa?.nama_lengkap}
        </div>
        <div>di Tempat</div>
      </div>
      <p style={{ marginTop: 16 }}>Dengan hormat,</p>
      <p style={{ textAlign: "justify" }}>
        Berdasarkan hasil pembinaan Bimbingan dan Konseling (BK) SMK Negeri 1 Sigumpar, dengan ini kami sampaikan
        bahwa siswa:
      </p>
      <div style={{ marginLeft: 24 }}>
        <div style={baris}>
          <span style={kunci}>Nama</span>: {data.siswa?.nama_lengkap}
        </div>
        <div style={baris}>
          <span style={kunci}>NISN</span>: {data.siswa?.nisn || "–"}
        </div>
        <div style={baris}>
          <span style={kunci}>Kelas</span>: {data.siswa?.nama_kelas || "–"}
        </div>
      </div>
      <p style={{ textAlign: "justify" }}>
        dikembalikan kepada orang tua/wali secara {sementara ? "sementara" : "permanen"}
        {c.tanggal_mulai ? ` terhitung mulai tanggal ${tanggalPanjang(c.tanggal_mulai)}` : ""}
        {sementara && c.tanggal_sampai ? ` sampai dengan ${tanggalPanjang(c.tanggal_sampai)}` : ""}.
      </p>
      <div style={{ marginLeft: 24 }}>
        <div style={{ fontWeight: 700 }}>Alasan pengembalian:</div>
        <div style={{ whiteSpace: "pre-line" }}>{c.alasan || "–"}</div>
        {c.dasar_pertimbangan && (
          <>
            <div style={{ fontWeight: 700, marginTop: 8 }}>Dasar pertimbangan:</div>
            <div style={{ whiteSpace: "pre-line" }}>{c.dasar_pertimbangan}</div>
          </>
        )}
      </div>
      <p style={{ marginTop: 12 }}>Sejak masa pengembalian, siswa berada di bawah pembinaan dan pengawasan orang tua/wali.</p>
      <p>Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>
      <TandaTangan
        daftar={[
          {
            atas: "Mengetahui,",
            jabatan: "Kepala Sekolah",
            // Arsip lama belum punya kepala_sekolah: tetap pakai nama pemutus.
            nama: data.kepala_sekolah?.nama || c.nama_pemutus || "[Nama Kepala Sekolah]",
            nip: data.kepala_sekolah?.nip,
          },
          { atas: "Yang menerima,", jabatan: "Orang Tua/Wali", nama: ortu?.nama || "........................", nip: false },
          { atas: "Hormat kami,", jabatan: data.penandatangan?.jabatan || "Guru BK", nama: data.penandatangan?.nama || "[Nama Guru BK]", nip: data.penandatangan?.nip },
        ]}
      />
    </>
  );
}

const ISI = {
  pemanggilan_ortu: IsiPemanggilan,
  pengembalian_siswa: IsiPengembalian,
};

/** Kertas A4 berisi surat. Ref dipakai untuk mencetak. */
const TemplateSurat = forwardRef(function TemplateSurat({ data }, ref) {
  const Isi = ISI[data.jenis_surat];
  return (
    <div
      ref={ref}
      style={{ ...huruf, background: "#fff", width: "100%", maxWidth: 560, margin: "0 auto", padding: "32px 36px", fontSize: 12, lineHeight: 1.5 }}
    >
      <KopSurat />
      <div style={{ textAlign: "right", margin: "12px 0" }}>Sigumpar, {tanggalPanjang(data.tanggal_surat)}</div>
      {Isi ? <Isi data={data} /> : <p>Template untuk jenis surat ini belum tersedia.</p>}
    </div>
  );
});

export default TemplateSurat;

