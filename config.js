"use strict";
/* Configuração pública do Supabase.
   SUPABASE_ANON_KEY é a chave pública (anon/publishable): ela pode ficar
   no navegador porque quem protege os dados é o RLS no banco.
   NUNCA coloque aqui a chave secreta (service_role/secret) — ela ignora
   o RLS e só pode existir em servidor/Edge Function.
   Chave publishable do projeto saas-os-dev, inserida em 2026-12-24. */
window.CLIMASUL_CONFIG = Object.assign({
  SUPABASE_URL: "https://pfokjtdqryepchqjxsnv.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_vbxCpXCesL3kwM8UW4Dpkg_YRj1NKdW"
}, window.CLIMASUL_CONFIG || {});
