import type { Category } from "./types.ts";

/** Plain-language steps for small organizations without a security team. */
export const ADVICE: Record<Category, { bn: string; steps: string[]; en: string }> = {
  sql_injection: {
    bn: "কেউ ওয়েবসাইটের ফর্ম বা লিংক দিয়ে আপনার ডেটাবেস পড়ার চেষ্টা করছে।",
    steps: ["ব্লকলিস্ট ডাউনলোড করে সার্ভারে বসান।", "ডেভেলপারকে বলুন সব ডেটাবেস কোয়েরি parameterized করতে।", "ডেটাবেসের ব্যাকআপ আছে কি না আজই দেখুন।"],
    en: "Someone is trying to read your database through a form or link. Block the address, use parameterized queries and check your backups.",
  },
  xss: {
    bn: "কেউ আপনার ওয়েবসাইটে ক্ষতিকর স্ক্রিপ্ট ঢোকানোর চেষ্টা করছে।",
    steps: ["রিভিউ ও কমেন্টে সন্দেহজনক লেখা থাকলে মুছে ফেলুন।", "ডেভেলপারকে বলুন ব্যবহারকারীর লেখা দেখানোর আগে escape করতে।", "অ্যাডমিনদের আবার লগইন করতে বলুন।"],
    en: "Someone is trying to place a harmful script on your site. Remove suspicious comments, escape user text and sign admins out.",
  },
  path_traversal: {
    bn: "কেউ সার্ভারের গোপন ফাইল পড়ার চেষ্টা করছে।",
    steps: ["ব্লকলিস্ট ডাউনলোড করে সার্ভারে বসান।", "ডাউনলোড লিংকে সরাসরি ফাইলের নাম নেওয়া বন্ধ করুন।", "সার্ভার ও প্লাগইন আপডেট করুন।"],
    en: "Someone is trying to read private server files. Block the address, stop accepting file names in links and update the server.",
  },
  brute_force: {
    bn: "কেউ বারবার পাসওয়ার্ড অনুমান করে লগইনের চেষ্টা করছে।",
    steps: ["সব অ্যাডমিন অ্যাকাউন্টে 2FA চালু করুন।", "দুর্বল বা একই পাসওয়ার্ড আজই বদলান।", "কয়েকবার ভুল হলে লগইন সাময়িক বন্ধ রাখার ব্যবস্থা করুন।"],
    en: "Someone is guessing passwords again and again. Turn on 2FA, change weak passwords and limit login attempts.",
  },
  scanner: {
    bn: "কেউ স্বয়ংক্রিয় টুল দিয়ে আপনার ওয়েবসাইটের দুর্বলতা খুঁজছে।",
    steps: ["পুরোনো প্লাগইন ও সফটওয়্যার আপডেট করুন।", "অপ্রয়োজনীয় অ্যাডমিন পেজ বন্ধ রাখুন।", "আগামী কয়েক দিন লগ খেয়াল করুন।"],
    en: "Someone is looking for weak spots with an automatic tool. Update old software, close unused admin pages and watch your logs.",
  },
  phishing: {
    bn: "একটি নকল ওয়েবসাইট মানুষের পাসওয়ার্ড বা পিন চুরি করছে।",
    steps: ["কর্মী ও গ্রাহকদের জানান, এই লিংকে যেন কেউ না ঢোকে।", "কেউ তথ্য দিয়ে থাকলে সঙ্গে সঙ্গে পাসওয়ার্ড ও পিন বদলান।", "ডোমেইনটি DNS ফিল্টারে ব্লক করুন।"],
    en: "A fake website is stealing passwords or PINs. Warn staff and customers, change exposed passwords and block the domain.",
  },
  malware: {
    bn: "ইমেইল বা ডাউনলোডের মাধ্যমে একটি ক্ষতিকর ফাইল ছড়াচ্ছে।",
    steps: ["ফাইলটি খুলবেন না, কাউকে পাঠাবেনও না।", "খুলে থাকলে কম্পিউটারটি ইন্টারনেট থেকে আলাদা করুন।", "অ্যান্টিভাইরাস আপডেট করে পুরো স্ক্যান চালান।"],
    en: "A harmful file is spreading by email or download. Do not open it, take affected computers offline and run a full scan.",
  },
};
