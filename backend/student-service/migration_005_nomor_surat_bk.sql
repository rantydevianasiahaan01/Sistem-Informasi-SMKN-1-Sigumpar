-- =========================================================================
-- Migration 005 (student-service): samakan batas panjang nomor surat BK.
--
-- Nomor surat diisi manual oleh Guru BK (T-01). pemanggilan_ortu dan
-- pengembalian_siswa sudah VARCHAR(60), tetapi arsip_surat_bk masih
-- VARCHAR(100). Nomor di arsip diambil dari catatan asalnya, jadi batasnya
-- disamakan menjadi 60 (database, API, OpenAPI, dan form).
--
-- Idempoten dan aman: kolom hanya dipersempit bila masih lebih dari 60 dan
-- TIDAK ada nomor yang lebih panjang dari 60. Jika ada, migration dilewati
-- dengan NOTICE dan datanya tidak diubah.
-- ALTER COLUMN TYPE tidak memicu trigger read-only arsip (trigger baris).
-- =========================================================================

DO $$
DECLARE
  panjang_kolom INTEGER;
  terpanjang INTEGER;
BEGIN
  SELECT character_maximum_length INTO panjang_kolom
  FROM information_schema.columns
  WHERE table_schema = current_schema()
    AND table_name = 'arsip_surat_bk'
    AND column_name = 'nomor_surat';

  IF panjang_kolom IS NULL OR panjang_kolom <= 60 THEN
    RETURN;
  END IF;

  SELECT COALESCE(MAX(LENGTH(nomor_surat)), 0) INTO terpanjang FROM arsip_surat_bk;

  IF terpanjang > 60 THEN
    RAISE NOTICE 'arsip_surat_bk.nomor_surat tidak dipersempit: ada nomor % karakter (> 60)', terpanjang;
    RETURN;
  END IF;

  ALTER TABLE arsip_surat_bk ALTER COLUMN nomor_surat TYPE VARCHAR(60);
END
$$;
