import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Modal } from "react-bootstrap";
import Select from "react-select";
import swal from "sweetalert";
import API from "../api/api";
import axiosClient from "../api/axiosClient";
import apiClient from "../services/apiClient";
import { getAuthToken } from "../services/authSession";
import profile from "../assets/images/profile/profile.png";
import avatar1 from "../assets/images/avatar/1.jpg";
import avatar2 from "../assets/images/avatar/2.jpg";
import avatar3 from "../assets/images/avatar/3.jpg";
import logo from "../assets/images/rti.png";
import qrcode from "../assets/images/qr.png";
import AppToast from "../components/common/AppToast";

// export const moduleNames = {
//   dashboard: "Dashboard",
//   "user-profile": "User Profile",
//   network: "Network",
//   wallets: "Wallet",
//   withdrawal: "Withdrawal",
//   news: "News",
//   "subscription-plan": "Subscription Plan",
//   "ecommerce-subscription": "E-Commerce Subscription",
//   "product-enquiry": "Product Enquiry",
//   advertisement: "Advertisement",
//   "ads-subscription": "Ads Subscription",
//   "ads-management": "Ads Management",
//   "ads-view-tracking": "Ads View Tracking",
//   "reports-product-enquiry": "Product Enquiry Reports",
//   "reports-user-wise": "User Wise Reports",
//   "reports-subscription": "Subscription Reports",
//   "reports-ads-view": "Ads View Reports",
//   "e-paper": "E-Paper",
//   quiz: "Quiz",
//   "offices-addresses": "Office Address",
//   "news-notification": "News Notification",
//   "contact-us": "Contact Us",
// };

const indianPhonePattern = "(?!([0-9])\\1{9})[6-9][0-9]{9}";
const emailPattern = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$";
const googleMapsPattern = "^https?:\\/\\/(www\\.)?(google\\.[a-z.]+\\/maps|maps\\.app\\.goo\\.gl|goo\\.gl\\/maps).+";



const rowKey = (row = {}) =>
  String(
    row._rowKey ||
    row.id ||
    row.profileId ||
    row.userId ||
    row.transactionId ||
    row.adId ||
    row.title ||
    row.sr ||
    ""
  );

const spoofedFormData = (method, data = {}) => {
  const payload = new FormData();
  if (data instanceof FormData) {
    for (const [key, value] of data.entries()) {
      payload.append(key, value);
    }
  } else {
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        payload.append(key, value);
      }
    });
  }
  payload.append("_method", method);
  return payload;
};

const deletedStorageKey = (slug) => `rti-deleted-${dataSlug(slug)}`;

const getDeletedKeys = (slug) => {
  try {
    const deletedKeys = JSON.parse(localStorage.getItem(deletedStorageKey(slug)) || "[]");
    return Array.isArray(deletedKeys) ? deletedKeys.map((value) => String(value)) : [];
  } catch {
    return [];
  }
};

const saveDeletedKeys = (slug, deletedKeys = []) => {
  localStorage.setItem(deletedStorageKey(slug), JSON.stringify(deletedKeys.filter(Boolean)));
};

const activeRecordKey = (slug) =>
  `rti-active-${slug}`;

const selectOption = (value) =>
  ({ value, label: value });

const toSelectOptions = (items = []) =>
  items.map(selectOption);

const CustomClearText = () =>
  "clear all";

const ClearIndicator = (props) => {
  const {
    children = <CustomClearText />,
    getStyles,
    innerProps: { ref, ...restInnerProps },
  } = props;
  return (
    <div {...restInnerProps} ref={ref} style={getStyles("clearIndicator", props)}>
      <div style={{ padding: "0px 5px" }}>{children}</div>
    </div>
  );
};

const ClearIndicatorStyles = (base, state) => ({
  ...base,
  cursor: "pointer",
  color: state.isFocused ? "blue" : "black",
});
const readFileAsDataUrl = (file) => new Promise((resolve) => {
  if (!(file instanceof File) || !file.size) {
    resolve("");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result || "");
  reader.onerror = () => resolve("");
  reader.readAsDataURL(file);
});

const formatDisplayDate = (value) => {
  if (!value) return "";
  const normalized = String(value).replace("T", " ");
  const looksLikeDate = /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s+[A-Za-z]{3,}|\d{1,2}-[A-Za-z]{3,}-\d{4}|[A-Za-z]{3,}\s+\d{1,2}/.test(normalized);
  if (!looksLikeDate && !(value instanceof Date)) return value;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return value;
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = parsed.toLocaleString("en-US", { month: "short" });
  return `${day}-${month}-${parsed.getFullYear()}`;
};

const extractTrailingNumber = (value) => {
  const match = String(value || "").match(/(\d+)(?!.*\d)/);
  return match ? Number(match[1]) : null;
};

const buildSequentialId = (slug, rows = []) => {
  const prefix = slug === "user-profile" ? "USR"
    : slug === "news" ? "NEWS"
      : slug === "ecom-buy" ? "BUY"
        : slug === "ecom-sell" ? "SELL"
          : slug.toUpperCase().slice(0, 3);
  const numericIds = rows
    .map((row) => extractTrailingNumber(row?.id ?? row?.userId ?? row?.profileId ?? row?.newsId ?? ""))
    .filter((value) => Number.isFinite(value))
    .map((value) => Number(value));
  const nextNumber = numericIds.length ? Math.max(...numericIds) + 1 : 1;
  return `${prefix}-${String(nextNumber).padStart(5, "0")}`;
};

const mergeRowsByKey = (storedRows = [], incomingRows = []) => {
  const merged = [];
  const seen = new Set();
  [...storedRows, ...incomingRows].forEach((row) => {
    const key = rowKey(row);
    if (!key || seen.has(key)) return;
    seen.add(key);
    merged.push(row);
  });
  return merged;
};

const toDateInputValue = (value) => {
  if (!value) return "";
  const parsed = new Date(String(value).replace(/-/g, " "));
  if (Number.isNaN(parsed.getTime())) return "";
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${parsed.getFullYear()}-${month}-${day}`;
};

const states = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
  "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
  "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

const unionTerritories = [
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const stateOptions = [...states, ...unionTerritories];

const districtMap = {
  "Andhra Pradesh": ["Anantapur", "Chittoor", "East Godavari", "Guntur", "Krishna", "Kurnool", "Nellore", "Visakhapatnam"],
  "Arunachal Pradesh": ["Itanagar Capital Complex", "Tawang", "West Kameng", "Lower Subansiri", "East Siang"],
  Assam: ["Guwahati", "Dibrugarh", "Jorhat", "Silchar", "Tezpur"],
  Bihar: ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Darbhanga"],
  Chhattisgarh: ["Raipur", "Bilaspur", "Durg", "Korba", "Raigarh"],
  Goa: ["North Goa", "South Goa"],
  Maharashtra: ["Pune", "Mumbai", "Nagpur", "Nashik"],
  Gujarat: ["Ahmedabad", "Surat", "Vadodara", "Rajkot"],
  Haryana: ["Gurugram", "Faridabad", "Hisar", "Karnal", "Panipat"],
  "Himachal Pradesh": ["Shimla", "Kangra", "Mandi", "Kullu", "Solan"],
  Jharkhand: ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh"],
  Karnataka: ["Bengaluru Urban", "Mysuru", "Mangaluru", "Belagavi", "Hubballi Dharwad"],
  Kerala: ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kannur"],
  "Madhya Pradesh": ["Bhopal", "Indore", "Jabalpur", "Gwalior", "Ujjain"],
  Manipur: ["Imphal East", "Imphal West", "Thoubal", "Bishnupur"],
  Meghalaya: ["East Khasi Hills", "West Garo Hills", "Ri Bhoi", "Jaintia Hills"],
  Mizoram: ["Aizawl", "Lunglei", "Champhai", "Kolasib"],
  Nagaland: ["Kohima", "Dimapur", "Mokokchung", "Wokha"],
  Odisha: ["Bhubaneswar", "Cuttack", "Puri", "Sambalpur", "Balasore"],
  Punjab: ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda"],
  "Uttar Pradesh": ["Lucknow", "Kanpur", "Varanasi", "Agra"],
  Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota"],
  Sikkim: ["Gangtok", "Namchi", "Gyalshing", "Mangan"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Salem", "Tiruchirappalli"],
  Telangana: ["Hyderabad", "Warangal", "Karimnagar", "Nizamabad", "Khammam"],
  Tripura: ["West Tripura", "Sepahijala", "Gomati", "North Tripura"],
  Uttarakhand: ["Dehradun", "Haridwar", "Nainital", "Udham Singh Nagar", "Almora"],
  "West Bengal": ["Kolkata", "Howrah", "Darjeeling", "Siliguri"],
  "Andaman and Nicobar Islands": ["South Andaman", "North and Middle Andaman", "Nicobar"],
  Chandigarh: ["Chandigarh"],
  "Dadra and Nagar Haveli and Daman and Diu": ["Dadra and Nagar Haveli", "Daman", "Diu"],
  Delhi: ["New Delhi", "Central Delhi", "South Delhi", "North Delhi", "East Delhi"],
  "Jammu and Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Udhampur"],
  Ladakh: ["Leh", "Kargil"],
  Lakshadweep: ["Kavaratti", "Agatti", "Minicoy"],
  Puducherry: ["Puducherry", "Karaikal", "Mahe", "Yanam"],
};

const talukaMap = {
  Pune: ["Haveli", "Mulshi", "Maval", "Baramati", "Shirur"],
  Mumbai: ["Andheri", "Borivali", "Kurla", "Dadar"],
  Nagpur: ["Nagpur Urban", "Kamptee", "Hingna", "Katol"],
  Nashik: ["Nashik", "Igatpuri", "Sinnar", "Dindori"],
  Ahmedabad: ["Daskroi", "Sanand", "Viramgam", "Dholka"],
  Surat: ["Chorasi", "Olpad", "Kamrej", "Bardoli"],
  Vadodara: ["Vadodara", "Padra", "Dabhoi", "Karjan"],
  Rajkot: ["Rajkot", "Gondal", "Jetpur", "Dhoraji"],
};

const defaultTalukas = [];

const newsCategories = [
  "Politics News", "National News", "International / World News", "Breaking News",
  "Business News", "Finance News", "Economy News", "Stock Market News", "Startup News",
  "Technology News", "AI / Artificial Intelligence News", "Cyber Security News",
  "Science News", "Space News", "Education News", "Exam News", "Government Job News",
  "Sports News", "Cricket News", "Football News", "Entertainment News", "Bollywood News",
  "Hollywood News", "Celebrity News", "OTT / Web Series News", "TV Show News", "Music News",
  "Gaming News", "Mobile & Gadget News", "Automobile News", "Electric Vehicle (EV) News",
  "Health News", "Fitness News", "Medical News", "Lifestyle News", "Fashion News",
  "Beauty News", "Food News", "Travel News", "Tourism News", "Weather News",
  "Environment News", "Climate Change News", "Agriculture News", "Real Estate News",
  "Property News", "Law & Crime News", "Court / Legal News", "Accident News",
  "Disaster News", "Viral News", "Social Media News", "Opinion / Editorial News",
  "Interviews", "Human Interest Stories", "Religion / Spiritual News",
  "Culture & Tradition News", "History News", "Local / City News", "Regional News",
  "State News", "Election News", "Defence / Military News", "Railway News",
  "Aviation News", "Infrastructure News", "Telecom News", "Cryptocurrency News",
  "Insurance News", "Banking News", "NGO / Social Work News", "Women Empowerment News",
  "Child Development News", "Startup Funding News", "Research & Innovation News",
  "Data Privacy News", "Internet Trends News", "Festival News", "Event Coverage News",
  "Documentary / Investigation News", "Other",
];

const users = [];

const moduleConfig = {
  dashboard: {
    title: "Dashboard",
    add: false,
    stats: [
      ["Total Users", "2", "fa-users", "primary", "all"],
      ["Premium Users", "1", "fa-crown", "warning", "premium"],
      ["Active Users", "1", "fa-user-check", "success", "active"],
      ["Inactive Users", "1", "fa-user-xmark", "danger", "inactive"],
    ],
    filters: ["search", "status", "userType"],
    rows: users,
    columns: [
      ["sr", "Sr.No"],
      ["profileId", "Profile ID"],
      ["profileImage", "Profile"],
      ["name", "Name"],
      ["phone", "Phone"],
      ["status", "Status"],
    ],
    actions: ["view", "status", "delete"],
    details: [
      "userId",
      "firstname",
      "lastname",
      "email",
      "mobileNumber",
      "state",
      "district",
      "taluka",
      "profile_image",
      "referralCode",
      "referredBy",
      "createdDate",
      "status",
    ],
    profileView: true,
  },
  "user-profile": {
    title: "User Profile",
    add: true,
    filters: ["search", "status", "userType"],
    rows: users,
    columns: [
      ["sr", "Sr.No"],
      ["profileId", "Profile ID"],
      ["profileImage", "Profile Image"],
      ["name", "Name"],
      ["phone", "Phone Number"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "status", "delete"],
    details: [
      "userId",
      "firstname",
      "lastname",
      "email",
      "mobileNumber",
      "state",
      "district",
      "taluka",
      "profile_image",
      "referralCode",
      "referredBy",
      "createdDate",
      "status",
    ],
    profileView: true,
    form: "user",
  },
  network: {
    title: "Network",
    add: false,
    filters: ["search", "status"],
    columns: [
      ["sr", "Sr.No"],
      ["userId", "User ID"],
      ["username", "Username"],
      ["level", "Referral Level"],
      ["amount", "Amount"],
      ["status", "Status"],
    ],
    actions: ["view"],
    details: [
      "userId",
      "username",
      "level",
      "amount",
      "status",
      "createdDate",
    ],
    form: "network",
  },
  wallets: {
    title: "Wallet",
    add: false,
    filters: ["userId"],
    columns: [
      ["sr", "Sr.No"],
      ["transactionId", "Transaction ID"],
      ["name", "User Name"],
      ["amount", "Amount"],
    ],
    actions: ["view", "delete"],
    details: ["id", "name", "userId", "amount", "source", "balanceAfter", "createdAt"],
  },
  withdrawal: {
    title: "Withdrawal",
    add: false,
    filters: ["userId"],
    columns: [
      ["sr", "Sr.No"],
      ["transactionId", "Request Code"],
      ["userId", "User ID"],
      ["amount", "Amount"],
      ["status", "Status"],
    ],
    actions: ["view", "delete"],
    details: [
      "id",
      "userId",
      "amount",
      "fee",
      "tdsAmount",
      "netAmount",
      "paymentMethod",
      "status",
      "paidAt",
    ],
  },
  news: {
    title: "News",
    add: false,
    filters: ["search", "status", "category"],
    rows: [],
    columns: [
      ["sr", "Sr.No"],
      ["id", "ID"],
      ["title", "Title"],
      ["author", "Author"],
      ["status", "Status"],
      ["category", "Category"],
    ],
    actions: ["view", "update", "delete", "status"],
    details: ["id", "title", "author", "category", "status", "mediaFile", "description", "createdAt"],
    form: "news",
  },
  "subscription-plan": {
    title: "Subscription Plan",
    add: true,
    filters: ["search", "status"],
    columns: [
      ["sr", "Sr.No"],
      ["title", "Subscription"],
      ["price", "Price"],
      ["offerPrice", "Offer Price"],
      ["credits", "Credits"],
      ["days", "Days"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "delete", "status"],
    details: ["title", "description", "price", "offerPrice", "credits", "days", "status"],
    form: "subscription",
  },
  "ecommerce-subscription": {
    title: "Ecom-Subscription",
    add: true,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "1",
        title: "Seller Growth Plan",
        description: "Monthly product listing plan with enquiry credits.",
        sub_id: "1",
        credits: "250",
        used_credit: "0",
        days: "30",
        price: "4999",
        offerPrice: "3999",
        status: "Active",
      },
      {
        sr: 2,
        id: "2",
        title: "Starter Product Plan",
        description: "Basic product enquiry subscription for new sellers.",
        sub_id: "2",
        credits: "75",
        used_credit: "0",
        days: "24",
        price: "1999",
        offerPrice: "1499",
        status: "Inactive",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["sub_id", "Sub ID"],
      ["title", "Subscription Title"],
      ["description", "Description"],
      ["credits", "Credits"],
      ["days", "Days"],
      ["price", "Price"],
      ["offerPrice", "Offer Price"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "delete", "status"],
    details: ["id", "sub_id", "title", "description", "credits", "days", "price", "offerPrice", "status", "createdAt", "updatedAt"],
    // When adding a new subscription, `used_credit` should not be shown in the add form.
    // The form component should omit `used_credit` for Add mode. Keeping it in details for View.
    form: "commerceSubscription",
  },
  /* "ecom-buy" module intentionally removed so Buy modules are hidden */
  "ecom-sell": {
    title: "Sell",
    add: true,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "SELL-001",
        user_id: "USR-2001",
        title: "Premium Office Desk Chair with Lumbar Support",
        sellerName: "Sharma Furniture",
        contact: "9876543210",
        location: "Mumbai, Maharashtra",
        price: "8999",
        quantity: "15",
        description: "High-quality ergonomic office chair with adjustable height, reclining back, and premium cushioning. Perfect for long working hours with excellent lumbar support and breathable mesh fabric.",
        status: "Active",
      },
      {
        sr: 2,
        id: "SELL-002",
        user_id: "USR-2002",
        title: "Stainless Steel Water Purifier System",
        sellerName: "Pure Water Solutions",
        contact: "9123456789",
        location: "Pune, Maharashtra",
        price: "12499",
        quantity: "8",
        description: "Advanced 7-stage RO+UV+UF water purification system with mineralizer. Purifies water at 30 liters per hour with TDS controller and automatic shut-off. Certified by BIS and NABL.",
        status: "Active",
      },
      {
        sr: 3,
        id: "SELL-003",
        user_id: "USR-2003",
        title: "Industrial Commercial Ceiling Fan",
        sellerName: "Cool Air Traders",
        contact: "9234567890",
        location: "Nashik, Maharashtra",
        price: "3499",
        quantity: "25",
        description: "Heavy-duty 1200mm ceiling fan ideal for large spaces like warehouses, factories, and commercial establishments. Equipped with 3-speed motor, durable aluminum blades, and low noise operation.",
        status: "Active",
      },
      {
        sr: 4,
        id: "SELL-004",
        user_id: "USR-2004",
        title: "Smart LED Home Automation Kit",
        sellerName: "TechHome Digital",
        contact: "9345678901",
        location: "Bangalore, Karnataka",
        price: "6999",
        quantity: "12",
        description: "Complete smart home automation kit with WiFi-enabled LED bulbs, switches, and voice control compatibility. Control lighting, fans, and appliances from your smartphone. Energy-efficient and eco-friendly solution.",
        status: "Active",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["user_id", "User ID"],
      ["title", "Product"],
      ["sellerName", "Seller"],
      ["price", "Price"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "delete", "status"],
    details: ["id", "user_id", "title", "sellerName", "contact", "location", "price", "quantity", "description", "status"],
    form: "ecomSell",
  },
  "product-enquiry": {
    title: "Product Enquiry",
    add: false,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "ENQ-1001",
        user_id: "USR-3001",
        productName: "Smart Water Purifier",
        customerName: "Rahul Patil",
        ownerName: "Amit Sharma",
        mobileNumber: "9876543210",
        email: "rahul.patil@example.com",
        productImage: avatar2,
        message: "Please share final price and delivery availability.",
        date: "14 May 2026",
        dateTime: "14 May 2026 11:30 AM",
        status: "Active",
      },
      {
        sr: 2,
        id: "ENQ-1002",
        user_id: "USR-3002",
        productName: "Office Desk Chair",
        customerName: "Priya Verma",
        ownerName: "National Store",
        mobileNumber: "9123456789",
        email: "priya.verma@example.com",
        productImage: avatar3,
        message: "Need bulk purchase quote for 12 chairs.",
        date: "13 May 2026",
        dateTime: "13 May 2026 04:15 PM",
        status: "Inactive",
      },
    ],
    columns: [
      ["id", "Enquiry ID"],
      ["user_id", "User ID"],
      ["productName", "Product Name"],
      ["customerName", "Customer Name"],
      ["ownerName", "Owner Name"],
      ["date", "Date"],
      ["status", "Status"],
    ],
    actions: ["view", "delete"],
    details: ["id", "user_id", "productName", "customerName", "ownerName", "mobileNumber", "email", "productImage", "message", "dateTime", "status"],
  },
  "e-paper": {
    title: "E-Paper",
    add: true,
    filters: ["search"],
    columns: [
      ["sr", "Sr.No"],
      ["id", "ID"],
      ["title", "Title"],
      ["pdfFiles", "PDF Files"],
      ["publishDate", "Publish Date"],
    ],
    actions: ["generatePdf", "view", "update", "delete"],
    details: ["id", "title", "pdfFiles", "publishDate", "totalPage"],
    form: "epaper",
  },
  quiz: {
    title: "Quiz",
    add: true,
    filters: ["search", "status", "subject", "difficulty"],
    rows: [
      {
        sr: 1,
        title: "RTI Basics",
        subject: "RTI",
        difficulty: "Easy",
        testType: "Practice (20 Q)",
        marks: "10",
        status: "Active",
        questions: [
          {
            question: "What is the full form of RTI?",
            marks: "5",
            optionA: "Right to Information",
            optionB: "Right to Internet",
            optionC: "Report to India",
            optionD: "Rules to Inform",
            correctAnswer: "A",
            explanation: "RTI stands for Right to Information.",
          },
          {
            question: "Which option is used for an RTI request?",
            marks: "5",
            optionA: "Information request",
            optionB: "Loan request",
            optionC: "Travel request",
            optionD: "Invoice request",
            correctAnswer: "A",
            explanation: "RTI is used to request information from public authorities.",
          },
        ],
        question: "What is the full form of RTI?",
        optionA: "Right to Information",
        optionB: "Right to Internet",
        optionC: "Report to India",
        optionD: "Rules to Inform",
        correctAnswer: "A",
        explanation: "RTI stands for Right to Information.",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["title", "Title"],
      ["subject", "Subject"],
      ["difficulty", "Difficulty"],
      ["testType", "Test Type"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "status", "delete"],
    details: ["title", "subject", "difficulty", "status", "testType", "marks", "question", "optionA", "optionB", "optionC", "optionD", "correctAnswer", "explanation"],
    form: "quiz",
  },
  advertisement: {
    title: "Advertisement",
    add: true,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "AD-301",
        adId: "AD-301",
        product: "RTI Course",
        image: avatar2,
        status: "Active",
        productName: "RTI Course",
        mediaFile: "course-ad.mp4",
        placement: "Home Banner",
        price: "4999",
        offerPrice: "2999",
        startDateTime: "2026-05-13T10:00",
        endDateTime: "2026-06-13T18:00",
        description: "Promotional ad for RTI training course.",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["adId", "Ad ID"],
      ["product", "Product"],
      ["imageThumb", "Image"],
      ["subscription_name", "Subscription"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "status", "delete"],
    details: ["id", "status", "productName", "subscription_name", "start_date", "end_date", "description"],
    form: "ad",
  },
  "ads-subscription": {
    title: "Advertisement Subscription",
    add: true,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "1",
        sub_id: "1",
        title: "Banner Boost Plan",
        description: "Sponsored banner visibility subscription.",
        price: "5999",
        offerPrice: "4999",
        credits: "10000",
        used_credit: "0",
        days: "30",
        status: "Active",
      },
      {
        sr: 2,
        id: "2",
        sub_id: "2",
        title: "Premium Spotlight Plan",
        description: "Featured placement with extra ad view credits.",
        price: "9999",
        offerPrice: "8499",
        credits: "25000",
        used_credit: "0",
        days: "28",
        status: "Active",
      },
      {
        sr: 3,
        id: "3",
        sub_id: "3",
        title: "Starter Local Ads",
        description: "Local city ad package for new advertisers.",
        price: "2999",
        offerPrice: "2499",
        credits: "5000",
        used_credit: "0",
        days: "24",
        status: "Inactive",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["sub_id", "Sub ID"],
      ["title", "Subscription Title"],
      ["description", "Description"],
      ["price", "Price"],
      ["offerPrice", "Offer Price"],
      ["credits", "Credits"],
      ["days", "Days"],
      ["status", "Status"],
    ],
    actions: ["view", "update", "delete", "status"],
    details: ["id", "sub_id", "title", "description", "price", "offerPrice", "credits", "days", "status", "createdAt", "updatedAt"],
    form: "adsSubscription",
  },
  "ads-management": {
    title: "Ads Management",
    add: false,
    filters: ["search", "status"],
    rows: [
      {
        sr: 1,
        id: "ADS-MGT-101",
        userId: "USR-1001",
        user: "Amit Sharma",
        subscriptionPlan: "Premium Spotlight Plan",
        adTitle: "Summer Product Campaign",
        status: "Active",
        views: "1840",
        startDate: "10 May 2026",
        adDetails: "Home page product banner with city targeting.",
      },
      {
        sr: 2,
        id: "ADS-MGT-102",
        userId: "USR-1002",
        user: "Priya Verma",
        subscriptionPlan: "Banner Boost Plan",
        adTitle: "Premium Seller Launch",
        status: "Inactive",
        views: "620",
        startDate: "03 May 2026",
        adDetails: "Expired premium placement ad.",
      },
      {
        sr: 3,
        id: "ADS-MGT-103",
        userId: "USR-1003",
        user: "National Store",
        subscriptionPlan: "Premium Spotlight Plan",
        adTitle: "Weekend Deal Banner",
        status: "Active",
        views: "2195",
        startDate: "16 May 2026",
        adDetails: "Category banner for weekend product offers.",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["userId", "User ID"],
      ["user", "User"],
      ["subscriptionPlan", "Subscription Plan"],
      ["adTitle", "Ad Title"],
      ["status", "Status"],
      ["views", "Views"],
      ["startDate", "Start Date"],
    ],
    actions: ["view", "delete"],
    details: ["userId", "user", "subscriptionPlan", "adTitle", "status", "views", "startDate", "adDetails"],
  },
  "ads-view-tracking": {
    title: "Ads View Tracking",
    add: false,
    filters: ["search"],
    rows: [
      {
        sr: 1,
        viewerName: "Rahul Patil",
        adName: "Summer Product Campaign",
        adOwner: "Amit Sharma",
        viewDate: "15 May 2026",
        device: "Android App",
        viewerProfile: "Premium buyer profile from Pune.",
        adDetails: "Home banner ad for e-commerce product promotion.",
        viewCount: "7",
        ipDeviceDetails: "103.45.12.18 / Android 15 / Chrome",
      },
      {
        sr: 2,
        viewerName: "Neha Shah",
        adName: "Premium Seller Launch",
        adOwner: "Priya Verma",
        viewDate: "14 May 2026",
        device: "Web",
        viewerProfile: "Registered user from Ahmedabad.",
        adDetails: "Seller subscription ad in listing screen.",
        viewCount: "3",
        ipDeviceDetails: "49.36.88.21 / Windows / Edge",
      },
      {
        sr: 3,
        viewerName: "Kiran More",
        adName: "Weekend Deal Banner",
        adOwner: "National Store",
        viewDate: "16 May 2026",
        device: "iOS App",
        viewerProfile: "Premium user browsing product category.",
        adDetails: "Category banner for weekend product offers.",
        viewCount: "5",
        ipDeviceDetails: "106.210.45.77 / iOS 18 / Safari",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["viewerName", "Viewer Name"],
      ["adName", "Ad Name"],
      ["adOwner", "Ad Owner"],
      ["viewDate", "View Date"],
      ["device", "Device"],
    ],
    actions: ["view", "delete"],
    details: ["viewerName", "adName", "adOwner", "viewDate", "device", "viewerProfile", "adDetails", "viewCount", "ipDeviceDetails"],
  },
  "reports-product-enquiry": {
    title: "Product Enquiry Reports",
    add: false,
    filters: ["search"],
    rows: [
      { sr: 1, product: "Smart Water Purifier", totalEnquiries: "38", owner: "Amit Sharma", date: "15 May 2026" },
      { sr: 2, product: "Office Desk Chair", totalEnquiries: "17", owner: "National Store", date: "14 May 2026" },
      { sr: 3, product: "RTI Training Course", totalEnquiries: "29", owner: "RTI Academy", date: "16 May 2026" },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["product", "Product"],
      ["totalEnquiries", "Total Enquiries"],
      ["owner", "Owner"],
      ["date", "Date"],
    ],
    actions: ["view", "delete"],
    details: ["product", "totalEnquiries", "owner", "date"],
  },
  "reports-user-wise": {
    title: "User Wise Reports",
    add: false,
    filters: ["search"],
    rows: [
      { sr: 1, user: "Amit Sharma", productsAdded: "24", totalEnquiries: "96" },
      { sr: 2, user: "Priya Verma", productsAdded: "11", totalEnquiries: "42" },
      { sr: 3, user: "National Store", productsAdded: "18", totalEnquiries: "61" },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["user", "User"],
      ["productsAdded", "Products Added"],
      ["totalEnquiries", "Total Enquiries"],
    ],
    actions: ["view", "delete"],
    details: ["user", "productsAdded", "totalEnquiries"],
  },
  "reports-subscription": {
    title: "Subscription Reports",
    add: false,
    filters: ["search"],
    rows: [
      { sr: 1, user: "Amit Sharma", plan: "Seller Growth Plan", days: "30 days" },
      { sr: 2, user: "Priya Verma", plan: "Starter Product Plan", days: "24 days" },
      { sr: 3, user: "National Store", plan: "Premium Spotlight Plan", days: "28 days" },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["user", "User"],
      ["plan", "Plan"],
      ["days", "Days"],
    ],
    actions: ["view", "delete"],
    details: ["user", "plan", "days"],
  },
  "reports-ads-view": {
    title: "Ads View Reports",
    add: false,
    filters: ["search"],
    rows: [
      { sr: 1, adTitle: "Summer Product Campaign", totalViews: "1840", uniqueUsers: "910" },
      { sr: 2, adTitle: "Premium Seller Launch", totalViews: "620", uniqueUsers: "280" },
      { sr: 3, adTitle: "Weekend Deal Banner", totalViews: "2195", uniqueUsers: "1040" },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["adTitle", "Ad Title"],
      ["totalViews", "Total Views"],
      ["uniqueUsers", "Unique Users"],
    ],
    actions: ["view", "delete"],
    details: ["adTitle", "totalViews", "uniqueUsers"],
  },
  "offices-addresses": {
    title: "Office Address",
    add: true,
    filters: ["search"],
    rows: [
      {
        sr: 1,
        id: "OFF-001",
        officeName: "Pune Office",
        address: "Shivaji Nagar, Pune",
        phone: "9876543210",
        email: "pune.office@example.com",
        mapLink: "https://maps.google.com",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["id", "ID"],
      ["officeName", "Office Name"],
      ["phone", "Phone"],
      ["email", "Email"],
    ],
    actions: ["view", "update", "delete"],
    details: ["id", "officeName", "address", "phone", "email", "mapLink"],
    form: "office",
  },
  "news-notification": {
    title: "News Notification",
    add: false,
    filters: ["search", "userType"],
    rows: [
      {
        sr: 1,
        id: "NOT-001",
        title: "Breaking News Alert",
        message: "New RTI notification has been published.",
        userType: "Premium Users",
        sentBy: "Admin",
        sentAt: "13 May 2026",
        createdAt: "13 May 2026",
        updatedAt: "13 May 2026",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["id", "ID"],
      ["title", "Title"],
      ["userType", "User Type"],
      ["sentBy", "Sent By"],
      ["sentAt", "Sent At"],
    ],
    actions: ["view", "send", "delete"],
    details: ["id", "title", "message", "userType", "sentBy", "sentAt", "createdAt", "updatedAt"],
    form: "notification",
  },
  "contact-us": {
    title: "Contact Us",
    add: false,
    filters: ["search"],
    rows: [
      {
        sr: 1,
        id: "CON-001",
        name: "Rahul Patil",
        email: "rahul.patil@example.com",
        phone: "9876543210",
        message: "Please share RTI membership information.",
        createdAt: "13 May 2026",
      },
    ],
    columns: [
      ["sr", "Sr.No"],
      ["id", "ID"],
      ["name", "Name"],
      ["email", "Email"],
      ["phone", "Phone"],
    ],
    actions: ["view", "delete"],
    details: ["id", "name", "email", "phone", "message", "createdAt"],
  },
};

const labels = {
  id: "ID",
  userId: "User ID",
  profileId: "Profile ID",
  firstname: "First Name",
  lastname: "Last Name",
  profile_image: "Profile Image",
  email: "Email",
  mobileNumber: "Mobile Number",
  phone: "Phone",
  state: "State",
  district: "District",
  taluka: "Taluka",
  referralCode: "Referral Code",
  referredBy: "Referred By",
  createdDate: "Created Date",
  status: "Status",
  username: "Username",
  minimumReferrals: "Minimum Referrals",
  commissionPercentage: "Commission Percentage",
  title: "Title",
  author: "Author",
  category: "Category",
  mediaFile: "Media File",
  description: "Description",
  createdAt: "Created At",
  updatedAt: "Updated At",
  role: "Role / पद",
  price: "Price (₹)",
  subscriptionStartDate: "Subscription Start Date",
  subscriptionEndDate: "Subscription End Date",
  pdfFiles: "PDF Files",
  publishDate: "Publish Date",
  totalPage: "Total Page",
  subject: "Subject",
  difficulty: "Difficulty",
  testType: "Test Type",
  tags: "Tags",
  question: "Question",
  optionA: "Option A",
  optionB: "Option B",
  optionC: "Option C",
  optionD: "Option D",
  correctAnswer: "Correct Answer",
  explanation: "Explanation",
  marks: "Marks",
  adId: "Ad ID",
  productName: "Product Name",
  placement: "Placement",
  offerPrice: "Offer Price (₹)",
  startDateTime: "Start Date & Time",
  endDateTime: "End Date & Time",
  officeName: "Office Name",
  address: "Address",
  mapLink: "Map Link",
  message: "Message",
  userType: "User Type",
  sentBy: "Sent By",
  sentAt: "Sent At",
  transactionId: "Transaction ID",
  amount: "Amount",
  source: "Source",
  balanceAfter: "Balance After",
  orderId: "Order ID",
  paymentId: "Payment ID",
  gstAmount: "GST Amount",
  totalAmount: "Total Amount",
  tdsAmount: "TDS Amount",
  netAmount: "Net Amount",
  paymentMethod: "Payment Method",
  paidAt: "Paid At",
  credits: "Credits",
  creditsUsed: "Credits Used",
  creditsLeft: "Credits Left",
  days: "Days",
  startDate: "Start Date",
  endDate: "End Date",
  customerName: "Customer Name",
  ownerName: "Owner Name",
  productImage: "Product Image",
  date: "Date",
  dateTime: "Date & Time",
  user: "User",
  adTitle: "Ad Title",
  views: "Views",
  adDetails: "Ad Details",
  viewerName: "Viewer Name",
  adName: "Ad Name",
  adOwner: "Ad Owner",
  viewDate: "View Date",
  device: "Device",
  viewerProfile: "Viewer User Profile",
  viewCount: "View Count",
  ipDeviceDetails: "IP / Device Details",
  product: "Product",
  totalEnquiries: "Total Enquiries",
  owner: "Owner",
  productsAdded: "Products Added",
  plan: "Plan",
  totalViews: "Total Views",
  uniqueUsers: "Unique Users",
};

const getConfig = (slug) => moduleConfig[slug] || moduleConfig.dashboard;

const dataSlug = (slug) => slug === "dashboard" ? "user-profile" : slug;
const storageKey = (slug) => `rti-module-${dataSlug(slug)}`;

const USER_API_SLUGS = ["dashboard", "user-profile"];
const MODULE_API_SLUGS = ["news", "e-paper", "quiz", "subscription-plan", "ecommerce-subscription", "ads-subscription", "wallets", "withdrawal", "advertisement", "ecom-sell"];
const LIVE_API_SLUGS = [...USER_API_SLUGS, ...MODULE_API_SLUGS, "network"];

const moduleApi = {
  "subscription-plan": {
    index: "/subscription-plans",
    add: "/subscription-plans",
    show: (id) => `/subscription-plans/${id}`,
    update: (id) => `/subscription-plans/${id}`,
    delete: (id) => `/subscription-plans/${id}`,
    status: (id) => `/subscription-plans/${id}/status`,
    singular: "subscription_plan",
  },
  withdrawal: {
    delete: (id) => `/withdrawals/${id}`,
  },
  wallets: {
    delete: (id) => `/wallet-transactions/${id}`,
  },
  "e-paper": {
    index: "/newspapers",
    add: "/newspapers",
    update: (id) => `/newspapers/${id}`,
    delete: (id) => `/newspapers/${id}`,
    singular: "newspaper",
  },
  news: {
    index: API.NEWS_INDEX,
    show: API.NEWS_SHOW,
    update: API.NEWS_UPDATE,
    delete: API.NEWS_DELETE,
    status: API.NEWS_STATUS,
  },
  advertisement: {
    index: "/ads-details",
    add: "/ads-details",
    show: (id) => `/ads-details/${id}`,
    update: (id) => `/ads-details/${id}`,
    delete: (id) => `/ads-details/${id}`,
    status: (id) => `/ads-details/${id}/status`,
    singular: "ads_details",
  },
  "ecom-sell": {
    index: "/ecom-details",
    add: "/ecom-details",
    show: (id) => `/ecom-details/${id}`,
    update: (id) => `/ecom-details/${id}`,
    delete: (id) => `/ecom-details/${id}`,
    status: (id) => `/ecom-details/${id}/status`,
    singular: "ecom_detail",
  },
  quiz: {
    index: API.QUIZ_INDEX,
    add: API.QUIZ_ADD,
    show: API.QUIZ_SHOW,
    update: API.QUIZ_UPDATE,
    delete: API.QUIZ_DELETE,
    restore: API.QUIZ_RESTORE,
    singular: "quiz_type",
  },
  "ecommerce-subscription": {
    index: API.ECOM_SUBSCRIPTION_INDEX,
    add: API.ECOM_SUBSCRIPTION_ADD,
    show: API.ECOM_SUBSCRIPTION_SHOW,
    update: API.ECOM_SUBSCRIPTION_UPDATE,
    delete: API.ECOM_SUBSCRIPTION_DELETE,
    status: API.ECOM_SUBSCRIPTION_STATUS,
    singular: "ecom_subscription",
    collection: "ecom_subscriptions",
  },
};

moduleApi["ads-subscription"] = moduleApi["subscription-plan"];

const resolveRecordIdentifier = (rowOrId) => {
  if (typeof rowOrId === "string") return rowOrId;
  if (rowOrId && typeof rowOrId === "object") {
    return String(
      rowOrId?.id ??
      rowOrId?.newsId ??
      rowOrId?.news_id ??
      rowOrId?.quizId ??
      rowOrId?.quiz_id ??
      rowOrId?.userId ??
      rowOrId?.profileId ??
      rowOrId?.transactionId ??
      rowOrId?.adId ??
      rowKey(rowOrId) ??
      ""
    );
  }
  return "";
};

const endpoint = (url, rowOrId) => {
  const id = resolveRecordIdentifier(rowOrId);
  if (typeof url === "function") return url(encodeURIComponent(id || ""));
  return String(url || "").replace("{user}", encodeURIComponent(id || ""));
};

const apiHeaders = () => {
  const token = getAuthToken();
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const buildMultipartHeaders = () => ({
  ...apiHeaders(),
  "Content-Type": "multipart/form-data",
});

const SUBSCRIPTION_API_SLUGS = ["ecommerce-subscription", "ads-subscription"];
const isSubscriptionApiSlug = (slug) => SUBSCRIPTION_API_SLUGS.includes(slug);
const moduleClientForSlug = (slug) =>
  slug === "news" ? axiosClient : apiClient;

const apiMessage = (errorOrResponse, fallback = "Something went wrong") => {
  const data = errorOrResponse?.response?.data || errorOrResponse?.data || errorOrResponse;
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.errors && typeof data.errors === "object") {
    const first = Object.values(data.errors).flat().find(Boolean);
    if (first) return first;
  }
  return data.message || data.error || fallback;
};

const isAdPlanModule = (slug) => slug === "subscription-plan" || slug === "ads-subscription";
const usesServerModuleRows = (slug) => isAdPlanModule(slug) || ["news", "quiz", "advertisement", "ecom-sell", "ecommerce-subscription"].includes(slug);

const readPath = (source, path) =>
  path.split(".").reduce((value, key) => value?.[key], source);

const extractRows = (payload) => {
  const candidates = [
    payload?.users,
    payload?.news,
    payload?.newspapers,
    payload?.ads_details,
    payload?.ecom_details,
    payload?.quiz,
    payload?.quizzes,
    payload?.quiz_types,
    payload?.quizTypes,
    payload?.ecom_subscriptions,
    payload?.ecomSubscriptions,
    payload?.ads_subscriptions,
    payload?.adsSubscriptions,
    payload?.data?.users,
    payload?.data?.news,
    payload?.data?.quiz,
    payload?.data?.quizzes,
    payload?.data?.quiz_types,
    payload?.data?.quizTypes,
    payload?.data?.ecom_subscriptions,
    payload?.data?.ecomSubscriptions,
    payload?.data?.ads_subscriptions,
    payload?.data?.adsSubscriptions,
    payload?.data?.recent_users,
    payload?.data?.recentUsers,
    payload?.data?.list,
    payload?.data?.data,
    payload?.records,
    payload?.data,
    payload,
  ];
  return candidates.find(Array.isArray) || [];
};

const normalizeStatus = (value) => {
  if (typeof value === "boolean") return value ? "Active" : "Inactive";
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "1" || normalized === "active" || normalized === "approved" || normalized === "paid" || normalized === "true") return "Active";
  if (normalized === "0" || normalized === "inactive" || normalized === "pending" || normalized === "failed" || normalized === "rejected" || normalized === "false") return "Inactive";
  return value || "Active";
};

const normalizeStatusValue = (value) => {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (Number(value) === 1) return 1;
  if (Number(value) === 0) return 0;
  const normalized = String(value || "Active").trim().toLowerCase();
  if (["active", "approved", "paid", "true", "1"].includes(normalized)) return 1;
  return 0;
};

const resolveLocationValue = (value, key) => {
  if (value && typeof value === "object") {
    return value[key] ?? value.name ?? "";
  }
  return value ?? "";
};

const getUserImageValue = (value) => {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    return value.url || value.path || value.src || value.image_url || value.imageUrl || value.file_url || value.fileUrl || "";
  }
  return "";
};

const resolveUserImageUrl = (value) => {
  const image = getUserImageValue(value);
  if (!image || /^(data:|blob:|https?:\/\/|\/\/)/i.test(image)) return image;

  const apiOrigin = import.meta.env.DEV
    ? new URL(import.meta.env.VITE_API_PROXY_TARGET || import.meta.env.VITE_API_BASE_URL || "https://demo.bhartiyamahitiadhikar.com").origin
    : new URL(apiClient.defaults.baseURL).origin;
  return new URL(image.replace(/\\/g, "/").replace(/^\/+/, ""), `${apiOrigin}/`).href;
};

const resolveProfileImagePath = (value) => {
  const image = getUserImageValue(value).replace(/\\/g, "/");
  if (!image || /^(data:|blob:|https?:\/\/|\/\/)/i.test(image)) return image;
  const path = image.replace(/^\/+/, "");
  return resolveUserImageUrl(path.startsWith("storage/") ? path : `storage/${path}`);
};

const isDeletedRow = (row = {}) => {
  if (row.deleted_at || row.deletedAt || row.trashed) return true;
  if (row.is_deleted === undefined || row.is_deleted === null || row.is_deleted === "") return false;
  if (typeof row.is_deleted === "boolean") return row.is_deleted;
  return Number(row.is_deleted) === 0;
};

const isStaticDummyRow = (row = {}) => {
  const dummyTokens = [row.name, row.username, row.user, row.ownerName, row.adOwner, row.title, row.productName, row.officeName]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return dummyTokens.includes("amit sharma") || dummyTokens.includes("new record");
};

const normalizeUserRow = (row = {}, index = 0) => {
  const imageFallback = resolveProfileImagePath(row.profile_image || row.profileImage);
  const image = resolveProfileImagePath(row.profile_image_url || row.profileImageUrl) || imageFallback || resolveUserImageUrl(
    [
      row.profile_photo_url,
      row.profilePhotoUrl,
      row.profile_photo,
      row.profilePhoto,
      row.profile_pic,
      row.profilePic,
      row.image_url,
      row.imageUrl,
      row.user_image,
      row.userImage,
      row.avatar_url,
      row.avatar,
      row.photo,
      row.picture,
      row.image,
    ].map(getUserImageValue).find(Boolean)
  );
  const rawName = row.name || row.full_name || row.fullName || row.username || row.title || "User";
  const firstname = row.firstname || row.first_name || row.firstName || rawName;
  const lastname = row.lastname || row.last_name || row.lastName || "";
  const name = row.name || [firstname, lastname].filter(Boolean).join(" ").trim() || rawName;
  const phone = row.phone || row.mobile || row.mobile_number || row.mobileNumber || "";
  const id = row.id || row.user_id || row.userId || row.profile_id || row.profileId || "";
  return {
    ...row,
    _rowKey: String(id || rowKey(row) || `user-${index}`),
    sr: row.sr || index + 1,
    id,
    userId: row.userId || row.user_id || id,
    profileId: row.profileId || row.profile_id || row.user_id || id,
    image,
    imageFallback,
    firstname,
    lastname,
    name,
    profile_image: row.profile_image || row.profileImage || row.image || "",
    username: row.username || name,
    email: row.email || "",
    phone,
    mobileNumber: row.mobileNumber || row.mobile_number || row.mobile || phone,
    state: resolveLocationValue(row.state, "state"),
    district: resolveLocationValue(row.district, "district"),
    taluka: resolveLocationValue(row.taluka, "taluka") || row.taluka_name || "",
    referralCode: row.referralCode || row.referral_code || "",
    referredBy: row.referredBy || row.referred_by || "",
    createdDate: formatDisplayDate(row.createdDate || row.created_at || row.createdAt) || "",
    createdAt: formatDisplayDate(row.createdAt || row.created_at) || "",
    updatedAt: formatDisplayDate(row.updatedAt || row.updated_at) || "",
    status: normalizeStatus(String(row.status ?? row.is_active ?? row.active ?? "")),
    userType: row.userType || row.user_type || row.type || "",
    planName: row.planName || row.plan_name || "",
    subscriptionStatus: normalizeStatus(row.subscriptionStatus || row.subscription_status || ""),
    bio: row.bio || row.description || "",
  };
};

const normalizeQuizQuestions = (row = {}) => {
  const questions = row.questions || row.quiz_questions || row.quizQuestions || row.question_list || [];
  if (Array.isArray(questions) && questions.length) {
    return questions.map((question) => ({
      ...question,
      question: question.question || question.title || question.name || "",
      marks: question.marks ?? question.mark ?? "",
      optionA: question.optionA || question.option_a || question.option?.A || question.option?.[0] || "",
      optionB: question.optionB || question.option_b || question.option?.B || question.option?.[1] || "",
      optionC: question.optionC || question.option_c || question.option?.C || question.option?.[2] || "",
      optionD: question.optionD || question.option_d || question.option?.D || question.option?.[3] || "",
      correctAnswer: question.correctAnswer || question.correct_answer || question.correct_ans || question.answer || "",
      explanation: question.explanation || question.explation || question.reason || "",
    }));
  }
  return [];
};

const normalizeModuleRow = (slug) => (row = {}, index = 0) => {
  if (slug === "advertisement" || slug === "ecom-sell") {
    const title = row.product_name || row.title;
    return {
      ...row,
      _rowKey: String(row.id),
      sr: index + 1,
      title,
      adId: row.id,
      product: title,
      productName: title,
      mediaFile: row.media ? "Current media" : "",
      mediaFileUrl: row.media,
      sellerName: row.username,
      location: row.city,
      contact: row.conatct,
      status: normalizeStatus(String(slug === "ecom-sell" && Number(row.status) === 2 ? 0 : row.status ?? "")),
    };
  }
  if (isAdPlanModule(slug)) {
    return {
      ...row,
      _rowKey: String(row.id),
      sr: index + 1,
      offerPrice: row.offer_price,
      sub_id: row.id,
      status: normalizeStatus(String(row.status ?? "")),
    };
  }
  if (slug === "e-paper") {
    return {
      ...row,
      _local: false,
      _rowKey: String(row.id),
      sr: row.sr || index + 1,
      publishDate: row.published_for_date || "",
      pdfFilesUrl: row.pdf_url || "",
      pdfFiles: row.pdf_url ? row.pdfFiles || "Open PDF" : "",
    };
  }
  const id = row.id || row.news_id || row.newsId || row.quiz_id || row.quizId || row.quiz_type_id || row.quizTypeId || row.subscription_id || row.subscriptionId || "";
  const questions = normalizeQuizQuestions(row);
  const image = row.image || row.media_url || row.productImage || row.product_image || row.mediaFileUrl || row.media_file_url || row.thumbnail || "";
  const sellerName = row.sellerName || row.seller_name || row.name || row.username || "";
  const productId = row.productId || row.product_id || row.productID || "";
  const userId = row.userId || row.user_id || row.profileId || "";
  return {
    ...row,
    _rowKey: String(id || rowKey(row) || `${slug}-${index}`),
    sr: row.sr || index + 1,
    id,
    userId,
    productId,
    sellerName,
    title: row.tittle || row.title || sellerName || row.name || row.quiz_title || row.quizTitle || "New Record",
    author: row.author || row.created_by || row.createdBy || "",
    category: row.category || row.news_category || row.newsCategory || "",
    sub_id: row.sub_id || row.subId || "",
    subject: row.subject || row.quiz_subject || row.quizSubject || "",
    difficulty: row.difficulty || row.level || "",
    testType: row.testType || row.test_type || row.quiz_type || row.type || "",
    status: normalizeStatus(row.status ?? row.is_active ?? row.active),
    mediaFile: row.mediaFile || row.media_file || row.media || row.file || "",
    mediaFileUrl: image,
    image: image || undefined,
    productImage: image || row.productImage || row.product_image || "",
    description: row.description || row.content || row.body || "",
    location: row.location || row.city || "",
    contact: row.contact || row.mobileNumber || row.mobile || row.phone || "",
    credit: row.credit || row.credits || "",
    credits: row.credits || row.credit || row.total_credit || row.total_credits || "",
    total_credit: row.total_credit || row.total_credits || row.credits || "",
    total_credits: row.total_credits || row.total_credit || row.credits || "",
    used_credit: row.used_credit || row.usedCredit || "",
    quantity: row.quantity || row.qty || "",
    price: row.price || row.cost || "",
    offerPrice: row.offerPrice || row.offer_price || "",
    offer_price: row.offer_price || row.offerPrice || "",
    days: row.days || "",
    is_deleted: row.is_deleted ?? row.isDeleted ?? "",
    createdAt: formatDisplayDate(row.createdAt || row.created_at) || "",
    updatedAt: formatDisplayDate(row.updatedAt || row.updated_at) || "",
    questions,
    question: questions[0]?.question || row.question || "",
    optionA: questions[0]?.optionA || row.optionA || row.option_a || "",
    optionB: questions[0]?.optionB || row.optionB || row.option_b || "",
    optionC: questions[0]?.optionC || row.optionC || row.option_c || "",
    optionD: questions[0]?.optionD || row.optionD || row.option_d || "",
    correctAnswer: questions[0]?.correctAnswer || row.correctAnswer || row.correct_answer || "",
    explanation: questions[0]?.explanation || row.explanation || "",
    marks: row.marks || questions.reduce((total, item) => total + Number(item.marks || 0), 0) || "",
  };
};

const dashboardStatsFromPayload = (payload) => {
  const stats = payload?.stats || payload?.data?.stats || payload?.counts || payload?.data?.counts || payload?.data || {};
  const get = (...paths) => paths.map((path) => readPath(stats, path)).find((value) => value !== undefined && value !== null);
  return {
    all: get("total_users", "totalUsers", "users", "total") ?? null,
    premium: get("premium_users", "premiumUsers", "premium") ?? null,
    active: get("active_users", "activeUsers", "active") ?? null,
    inactive: get("inactive_users", "inactiveUsers", "inactive") ?? null,
  };
};

const userPayloadFromRecord = (record = {}) => {
  const payload = new FormData();
  const firstName = record.firstname || record.name || record.username || "";
  const lastName = record.lastname || "";
  payload.append("firstname", firstName);
  payload.append("lastname", lastName);
  payload.append("email", record.email || "");
  payload.append("phone", record.phone || record.mobileNumber || "");
  if (record.password) payload.append("password", record.password);
  payload.append("status", normalizeStatusValue(record.status));
  payload.append("bio", record.bio || record.description || "");
  return payload;
};

const loadUsersFromApi = async (slug) => {
  if (slug === "dashboard") {
    const dashboardResponse = await apiClient.get(API.DASHBOARD, { headers: apiHeaders(), timeout: 12000 });
    let rows = extractRows(dashboardResponse.data).map(normalizeUserRow);
    if (!rows.length) {
      const usersResponse = await apiClient.get(API.USERS, { headers: apiHeaders(), timeout: 12000 });
      rows = extractRows(usersResponse.data).map(normalizeUserRow);
    }
    return { rows, stats: dashboardStatsFromPayload(dashboardResponse.data) };
  }
  const response = await apiClient.get(API.USERS, { headers: apiHeaders(), timeout: 12000 });
  const users = response.data?.users ?? response.data?.data?.users ?? response.data?.data ?? response.data;
  if (!Array.isArray(users)) throw new Error("The Users API did not return a user list.");
  return { rows: users.map(normalizeUserRow), stats: null };
};

const saveUserToApi = async (record, mode, currentRow = {}) => {
  const payload = userPayloadFromRecord(record);
  const response = mode === "Add"
    ? await apiClient.post(API.USERS_ADD, payload)
    : await apiClient.post(endpoint(API.USERS_UPDATE, currentRow), payload);
  const apiRow = response.data?.user;
  if (!apiRow?.id) throw new Error("The API did not return the saved user.");
  return normalizeUserRow(apiRow);
};

const deleteUserFromApi = (row) => {
  const payload = spoofedFormData("DELETE");
  return apiClient.post(endpoint(API.USERS_DELETE, row), payload, { headers: apiHeaders(), timeout: 12000 });
};

const updateUserStatusInApi = async (row, status) => {
  const payload = new FormData();
  payload.append("status", normalizeStatusValue(status));
  payload.append("_method", "PATCH");
  return apiClient.post(endpoint(API.USERS_STATUS, row), payload, { headers: apiHeaders(), timeout: 12000 });
};

const modulePayloadFromForm = (slug, record = {}, form) => {
  const formData = form ? new FormData(form) : new FormData();
  const payload = new FormData();
  const append = (key, value) => {
    if (value !== undefined && value !== null && value !== "") payload.append(key, value);
  };

  if (slug === "e-paper") {
    append("title", formData.get("title"));
    append("published_for_date", formData.get("publish-date"));
    const pdf = formData.get("pdf-files");
    if (pdf instanceof File && pdf.size) append("pdf", pdf);
    return payload;
  }

  if (slug === "news") {
    append("tittle", record.title);
    append("status", normalizeStatusValue(record.status));
    append("description", record.description);
    const mediaFile = formData.get("media-file");
    if (mediaFile instanceof File && mediaFile.size) {
      if (mediaFile.type.startsWith("image/")) {
        append("media_type", 1);
        append("images[]", mediaFile);
      } else if (mediaFile.type.startsWith("video/")) {
        append("media_type", 2);
        append("media", mediaFile);
      } else if (mediaFile.type === "application/pdf" || /\.pdf$/i.test(mediaFile.name)) {
        append("media_type", 3);
        append("media", mediaFile);
      }
    }
    return payload;
  }

  if (slug === "advertisement" || slug === "ecom-sell") {
    for (const [key, value] of formData) {
      if (!(value instanceof File)) append(key, value);
    }
    payload.set("status", slug === "ecom-sell" && record.status === "Inactive" ? 2 : normalizeStatusValue(record.status));
    if (slug === "ecom-sell") payload.set("type", "ecom");
    const media = formData.get("media-file");
    if (media instanceof File && media.size) {
      if (slug === "ecom-sell") {
        append("images[]", media);
      } else {
        const video = media.type.startsWith("video/");
        append("media_type", video ? 2 : 1);
        append(video ? "video" : "image", media);
      }
    }
    return payload;
  }

  if (slug === "ecommerce-subscription") {
    append("title", record.title);
    append("description", record.description);
    append("credits", record.credits);
    append("days", record.days);
    append("price", record.price);
    append("offer_price", record.offerPrice || record.offer_price);
    append("status", normalizeStatusValue(record.status));
    return payload;
  }

  throw new Error("This module has no configured form payload.");
};

const extractSavedRow = (payload, slug) => {
  const singular = moduleApi[slug]?.singular || (slug === "news" ? "news" : "quiz");
  return payload?.[singular] || payload?.data?.[singular] || payload?.data?.record || payload?.record || payload?.data || payload;
};

const loadModuleFromApi = async (slug) => {
  const response = await moduleClientForSlug(slug).get(moduleApi[slug].index, { headers: apiHeaders(), timeout: 12000 });
  if (isAdPlanModule(slug)) {
    const plans = response.data?.subscription_plans;
    if (!Array.isArray(plans)) throw new Error("The API did not return a subscription plan list.");
    return plans.map(normalizeModuleRow(slug));
  }
  return extractRows(response.data).map(normalizeModuleRow(slug));
};

const showModuleFromApi = async (slug, row) => {
  const detailIdentifier = resolveRecordIdentifier(row);
  const response = await moduleClientForSlug(slug).get(endpoint(moduleApi[slug]?.show, detailIdentifier), { headers: apiHeaders(), timeout: 12000 });
  const record = extractSavedRow(response.data, slug);
  if (slug !== "quiz") return normalizeModuleRow(slug)(record);
  const { data } = await apiClient.get("/question-ans", { params: { quiz_type_id: detailIdentifier } });
  if (!Array.isArray(data?.questions)) throw new Error("The API did not return the quiz questions.");
  return normalizeModuleRow(slug)({ ...record, questions: data.questions });
};

const saveQuizToApi = async (record, currentRow, form, onPaperSaved) => {
  const fields = new FormData(form);
  const questions = record.questions.map((question) => ({
    id: question.id,
    question: question.question,
    option: { A: question.optionA, B: question.optionB, C: question.optionC, D: question.optionD },
    correct_ans: question.correctAnswer,
    explation: question.explanation,
    marks: Number(question.marks),
  }));
  if (questions.length !== form.querySelectorAll("[data-question-number]").length || questions.some((question) =>
    !question.option[question.correct_ans]?.trim() || Object.values(question.option).filter((option) => option.trim()).length < 2
  )) {
    throw new Error("Fill each quiz question and select a valid correct answer before saving.");
  }
  const paper = {
    group_key: fields.get("group_key"),
    title: record.title,
    subject: record.subject,
    difficulty: record.difficulty,
    test_type: record.testType,
    time_in_min: Number(fields.get("time_in_min")),
    status: normalizeStatusValue(record.status),
  };
  const response = currentRow.id
    ? await apiClient.put(endpoint(API.QUIZ_UPDATE, currentRow), paper)
    : await apiClient.post(API.QUIZ_ADD, paper);
  const quiz = response.data?.quiz_type;
  if (!quiz?.id) throw new Error("The API did not return the saved quiz paper.");
  onPaperSaved(quiz);
  const existing = questions.filter((question) => question.id);
  const existingIds = new Set(existing.map((question) => String(question.id)));
  const removed = (currentRow.questions || []).filter((question) => question.id && !existingIds.has(String(question.id)));
  const added = questions.filter((question) => !question.id);
  if (existing.length) await apiClient.put(`/question-ans/${quiz.id}`, { questions: existing });
  for (const question of removed) {
    try {
      await apiClient.delete(`/question-ans/${question.id}`);
    } catch (error) {
      if (error.response?.status !== 404) throw error;
    }
  }
  if (added.length) await apiClient.post("/question-ans", { quiz_type_id: quiz.id, group_key: quiz.group_key, questions: added });
  return normalizeModuleRow("quiz")(quiz);
};

const saveModuleToApi = async (slug, record, mode, currentRow = {}, form) => {
  const endpoints = moduleApi[slug];
  if (!endpoints) return record;
  if (mode === "Add" && !endpoints.add) throw new Error("This module has no admin create API.");
  if (isAdPlanModule(slug)) {
    const data = new FormData(form);
    const days = data.get("days");
    const payload = {
      title: data.get("title"),
      description: data.get("description"),
      credits: Number(data.get("credits")),
      price: Number(data.get("price")),
      offer_price: Number(data.get("offer-price")),
      days: days === "" ? null : Number(days),
      status: normalizeStatusValue(data.get("status")),
    };
    const response = mode === "Add"
      ? await apiClient.post(endpoints.add, payload)
      : await apiClient.put(endpoint(endpoints.update, currentRow), payload);
    const plan = response.data?.subscription_plan;
    if (!plan?.id) throw new Error("The API did not return the saved subscription plan.");
    return normalizeModuleRow(slug)(plan);
  }
  const payload = modulePayloadFromForm(slug, record, form);
  if (slug === "e-paper") {
    const isUpdate = mode !== "Add" && !currentRow._local;
    if (isUpdate && !currentRow.id) throw new Error("Open the E-Paper from the list before updating it.");
    if (!payload.has("pdf") && currentRow._local && currentRow.pdfFilesUrl?.startsWith("data:")) {
      const pdf = await fetch(currentRow.pdfFilesUrl).then((response) => response.blob());
      payload.append("pdf", pdf, currentRow.pdfFiles);
    }
    if (isUpdate) payload.append("_method", "PUT");
    const response = await apiClient.post(isUpdate ? endpoint(endpoints.update, currentRow) : endpoints.add, payload, {
      headers: apiHeaders(),
      timeout: 120000,
    });
    const newspaper = response.data?.newspaper;
    if (!newspaper?.id) throw new Error("The server did not return the saved E-Paper.");
    return normalizeModuleRow(slug)({ ...record, ...newspaper });
  }
  const requestPayload = new FormData();
  payload.forEach((value, key) => requestPayload.append(key, value));
  if (mode !== "Add") requestPayload.append("_method", "PUT");
  const client = moduleClientForSlug(slug);
  const requestConfig = slug === "news"
    ? { headers: buildMultipartHeaders(), timeout: 12000 }
    : { headers: apiHeaders(), timeout: 12000 };
  const response = mode === "Add"
    ? await client.post(endpoints.add, requestPayload, requestConfig)
    : await client.post(endpoint(endpoints.update, currentRow), requestPayload, requestConfig);
  const apiRow = extractSavedRow(response.data, slug);
  if (!apiRow?.id) throw new Error("The API did not return the saved record.");
  return normalizeModuleRow(slug)({ ...record, ...apiRow, _local: false });
};

const deleteModuleFromApi = (slug, row) => {
  if (slug === "e-paper" && row._local) return;
  if (isAdPlanModule(slug)) return apiClient.delete(endpoint(moduleApi[slug].delete, row));
  const payload = spoofedFormData("DELETE");
  if (isSubscriptionApiSlug(slug)) payload.append("is_deleted", "0");
  const client = moduleClientForSlug(slug);
  const requestConfig = slug === "news"
    ? { headers: buildMultipartHeaders(), timeout: 12000 }
    : { headers: apiHeaders(), timeout: 12000 };
  return client.post(endpoint(moduleApi[slug]?.delete, row), payload, requestConfig);
};

const updateModuleStatusInApi = async (slug, row, status) => {
  const endpoints = moduleApi[slug];
  if (slug === "ecom-sell" || slug === "advertisement") {
    await apiClient.patch(endpoint(endpoints.status, row), {
      status: slug === "ecom-sell" && status === "Inactive" ? 2 : normalizeStatusValue(status),
    });
    return status;
  }
  if (isAdPlanModule(slug)) {
    const { data } = await apiClient.patch(endpoint(endpoints.status, row), { status: normalizeStatusValue(status) });
    if (!data?.subscription_plan?.id) throw new Error("The API did not return the updated subscription plan.");
    return normalizeModuleRow(slug)(data.subscription_plan).status;
  }
  const payload = new FormData();
  payload.append("status", normalizeStatusValue(status));
  payload.append("_method", "PATCH");
  const client = moduleClientForSlug(slug);
  const requestConfig = slug === "news"
    ? { headers: buildMultipartHeaders(), timeout: 12000 }
    : { headers: apiHeaders(), timeout: 12000 };
  await client.post(endpoint(endpoints.status || endpoints.update, row), payload, requestConfig);
  return status;
};

const restoreQuizFromApi = (row) =>
  apiClient.post(endpoint(API.QUIZ_RESTORE, row), {}, { headers: apiHeaders(), timeout: 12000 });

const isRestorableQuizRow = (slug, row = {}) =>
  slug === "quiz" && isDeletedRow(row);

let serverNewspapers = [];

const readStoredRows = (slug) => {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey(slug)) || "[]");
    return Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : [];
  } catch {
    return [];
  }
};

const getStoredRows = (slug) => slug === "e-paper"
  ? [...serverNewspapers, ...readStoredRows(slug)]
  : readStoredRows(slug);

const saveStoredRows = (slug, rows) => {
  if (slug === "e-paper") {
    const legacyRows = rows.filter((row) => row._local);
    if (JSON.stringify(legacyRows) !== JSON.stringify(readStoredRows(slug))) {
      localStorage.setItem(storageKey(slug), JSON.stringify(legacyRows));
    }
    serverNewspapers = rows.filter((row) => !row._local);
    return;
  }
  localStorage.setItem(storageKey(slug), JSON.stringify(rows));
};

const getRows = (slug) => {
  const storedRows = getStoredRows(slug).filter((row) => !isStaticDummyRow(row));
  if (storedRows.length !== getStoredRows(slug).length) {
    saveStoredRows(slug, storedRows);
  }
  const storedKeys = new Set(storedRows.map(rowKey));
  const deletedKeys = new Set(getDeletedKeys(slug));
  const baseRows = (getConfig(dataSlug(slug)).rows || getConfig(slug).rows || [])
    .filter((row) => !isStaticDummyRow(row))
    .filter((row) => !storedKeys.has(rowKey(row)))
    .filter((row) => !deletedKeys.has(rowKey(row)));
  return [...storedRows, ...baseRows].filter((row) => row && typeof row === "object" && !isDeletedRow(row));
};
const updateStoredRow = (slug, updatedRow) => {
  const key = rowKey(updatedRow);
  const rows = getRows(slug);
  const nextRows = rows.some((item) => rowKey(item) === key)
    ? rows.map((item) => rowKey(item) === key ? updatedRow : item)
    : [updatedRow, ...rows];
  saveStoredRows(slug, nextRows);
  return nextRows;
};
const activeRow = (slug, requireSelection = false) => {
  const rows = getRows(slug);
  const activeKey = sessionStorage.getItem(activeRecordKey(slug));
  return rows.find((row) => rowKey(row) === activeKey) || (requireSelection ? {} : rows[0]) || {};
};

const pickRecordTitle = (row) => {
  const record = row || {};
  return record.sellerName || record.name || record.username || record.title || record.productName || record.officeName || record.userId || record.transactionId || record.id || "this record";
};

const pickRecordSubTitle = (row) => {
  const record = row || {};
  return record.email || record.phone || record.orderId || record.transactionId || record.userType || record.category || record.amount || "";
};

const mobilePrimaryText = (row = {}) => {
  const title = row.title || row.sellerName || row.name || row.username || row.productName || row.adTitle || row.adName || row.product || row.officeName || row.user || row.viewerName || row.id || "Record";
  const category = row.category || row.location || "";
  return category ? `${title} • ${category}` : title;
};

const mobileSecondaryText = (row = {}) =>
  row.userId || row.productId || row.profileId || row.transactionId || row.orderId || row.adId || row.plan || row.viewerProfile || row.email || row.phone || row.id || "";

const mobileMetaText = (row = {}) =>
  row.phone || row.contact || row.email || row.category || row.location || row.amount || row.views || row.totalViews || row.totalEnquiries || row.days || row.createdAt || row.date || row.viewDate || "";

const isPositiveStatus = (status) => normalizeStatus(status) === "Active";
const nextStatusForSlug = (slug, status = "Active") => {
  return isPositiveStatus(status) ? "Inactive" : "Active";
};

const statusBadge = (status) => {
  const normalizedStatus = normalizeStatus(status);
  return (
    <span className={`badge light badge-${normalizedStatus === "Active" ? "success" : "danger"}`}>
      {normalizedStatus || "Active"}
    </span>
  );
};

const logStatusChange = (row, status) => {
  const numericStatus = Number(normalizeStatusValue(status));
  console.log("status", pickRecordTitle(row), status, numericStatus);
};

const StatusToggle = ({ status = "Active", onClick = () => { } }) => (
  <button
    type="button"
    className={`rti-status-toggle ${isPositiveStatus(status) ? "active" : "inactive"}`}
    onClick={onClick}
  >
    <span />
    {status || "Active"}
  </button>
);

const PageHeading = ({ title, icon, description, children }) => (
  <div className="rti-page-heading">
    {children}
    {icon && <span className="rti-page-heading-icon"><i className={icon} aria-hidden="true" /></span>}
    <div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
  </div>
);

const FilterBar = ({ filters = [], values, onChange, onReset, slug }) => {
  const [open, setOpen] = useState(false);
  if (!filters.length) return null;
  const hasActiveFilters = Object.values(values || {}).some((value) => String(value || "").trim());
  const statusOptions = slug === "withdrawal" ? ["Approved", "Failed", "Pending"] : ["Active", "Inactive"];
  const selectFilters = {
    state: ["State", stateOptions],
    district: ["District", Object.values(districtMap).flat()],
    taluka: ["Taluka", defaultTalukas],
    status: ["Status", statusOptions],
    filterStatus: ["Filter Status", statusOptions],
    category: ["Category", newsCategories],
    subject: ["Subject", ["RTI", "BNS", "Journalism"]],
    difficulty: ["Difficulty", ["Easy", "Medium", "Hard"]],
    testType: ["Test Type", ["Practice (20 Q)", "Training (50 Q)", "Exam (100 Q)"]],
    correctAnswer: ["Correct Answer", ["A", "B", "C", "D"]],
    userType: ["User Type", ["Free", "Premium", "All Users", "Premium Users", "Inactive Users"]],
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline-primary btn-sm rti-filter-header-btn"
        onClick={() => setOpen(true)}
      >
        <i className="fas fa-filter me-2" />
        Filters
      </button>
      <Modal show={open} onHide={() => setOpen(false)} centered dialogClassName="rti-filter-modal">
        <Modal.Header closeButton>
          <Modal.Title>Filters</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="row filter-row">
            {filters.includes("search") && (
              <div className="col-md-6 col-12">
                <input className="form-control mb-3" type="search" placeholder="Search..." value={values.search} onChange={(event) => onChange("search", event.target.value)} />
              </div>
            )}
            {Object.entries(selectFilters).map(([name, [label, options]]) => filters.includes(name) && (
              <div className="col-md-6 col-12" key={name}>
                <Select
                  isSearchable={false}
                  options={toSelectOptions(options)}
                  className="custom-react-select mb-3"
                  classNamePrefix="rti-react-select"
                  isClearable
                  placeholder={label}
                  value={values[name] ? selectOption(values[name]) : null}
                  onChange={(option) => onChange(name, option?.value || "")}
                />
              </div>
            ))}
            <div className="col-md-6 col-12">
              <input type="date" name="datepicker" className="form-control mb-3" value={values.dateFilter} onChange={(event) => onChange("dateFilter", event.target.value)} />
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          {hasActiveFilters && <button className="btn btn-danger light" type="button" onClick={onReset}>Remove</button>}
          <button className="btn btn-primary" type="button" onClick={() => setOpen(false)}>
            <i className="fa fa-search me-1" />
            Filter
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

const DashboardCards = ({ stats = [], selected = "all", onSelect, showProgress = true }) => (
  <div className="row rti-dashboard-cards">
    {stats.map(([label, value, icon, color, key], index) => (
      <div className="col" key={label}>
        <button type="button" className={`card avtivity-card w-100 text-start ${selected === key ? "rti-card-active" : ""}`} aria-pressed={selected === key} onClick={() => onSelect(key)}>
          <div className="card-body">
            <div className="media align-items-center">
              <span className={`activity-icon bgl-${color} me-md-4 me-3`}>
                <i className={`fa ${icon} text-${color} fs-24`} />
              </span>
              <div className="media-body">
                <p className="fs-14 mb-2">{label}</p>
                <span className="title text-black font-w600">{value}</span>
              </div>
            </div>
          </div>
          {showProgress && <div className="rti-card-progress">
            <div
              className={`progress-bar progress-bar-striped bg-${color}`}
              style={{ width: `${[85, 70, 55, 65, 45][index] || 60}%` }}
            />
          </div>}
          <div className={`effect bg-${color}`} />
        </button>
      </div>
    ))}
  </div>
);

const setActiveRecord = (slug, row) => {
  sessionStorage.setItem(activeRecordKey(slug), rowKey(row));
};

const openWithdrawalInvoice = (row) => {
  const subtotal = Number(row.amount || 0);
  const gst = Number(row.gstAmount || 0);
  const total = Number(row.totalAmount || subtotal + gst);
  const invoiceHtml = `
    <html>
      <head>
        <title>Invoice ${row.transactionId || ""}</title>
        <style>
          body{font-family:Arial,sans-serif;margin:24px;color:#111827}.card{border:1px solid #ddd;border-radius:8px}.card-header{padding:14px 18px;border-bottom:1px solid #ddd}.card-body{padding:18px}.row{display:flex;flex-wrap:wrap;margin:0 -10px}.col{padding:10px;flex:1 1 240px}.right{text-align:right}.center{text-align:center}.brand{display:flex;align-items:center;gap:10px;margin-bottom:12px}.brand img{height:52px}.qr{width:110px}.table{width:100%;border-collapse:collapse;margin:18px 0}.table th,.table td{border-bottom:1px solid #e5e7eb;padding:10px;text-align:left}.table th.right,.table td.right{text-align:right}.table th.center,.table td.center{text-align:center}.summary{margin-left:auto;width:320px}.summary td{padding:8px;border-bottom:1px solid #e5e7eb}@media print{button{display:none}}
        </style>
      </head>
      <body>
        <div class="card">
          <div class="card-header">Invoice <strong>${formatDisplayDate(row.paidAt || row.createdAt || new Date())}</strong><span style="float:right"><strong>Status:</strong> ${row.status || "Pending"}</span></div>
          <div class="card-body">
            <div class="row">
              <div class="col"><h6>From:</h6><strong>RTI Admin Dashboard</strong><div>Roofze Digital Hub</div><div>Email: admin@rti.com</div><div>Phone: +91 98765 43210</div></div>
              <div class="col"><h6>To:</h6><strong>${row.userId || "User"}</strong><div>Order: ${row.orderId || "-"}</div><div>Payment: ${row.paymentId || "-"}</div><div>Method: ${row.paymentMethod || "-"}</div></div>
              <div class="col"><div class="brand"><img src="${logo}" /><strong>RTI</strong></div><span>Please verify exact amount:<strong style="display:block">₹${total}</strong><strong>${row.transactionId || "-"}</strong></span><br/><small>Generated from withdrawal details</small><div><img src="${qrcode}" class="qr" /></div></div>
            </div>
            <table class="table"><thead><tr><th class="center">#</th><th>Item</th><th>Description</th><th class="right">Unit Cost</th><th class="center">Qty</th><th class="right">Total</th></tr></thead><tbody>
              <tr><td class="center">1</td><td>Withdrawal</td><td>${row.transactionId || "Withdrawal request"}</td><td class="right">₹${subtotal}</td><td class="center">1</td><td class="right">₹${subtotal}</td></tr>
              <tr><td class="center">2</td><td>GST</td><td>Tax Amount</td><td class="right">₹${gst}</td><td class="center">1</td><td class="right">₹${gst}</td></tr>
            </tbody></table>
            <table class="summary"><tbody><tr><td><strong>Subtotal</strong></td><td class="right">₹${subtotal}</td></tr><tr><td><strong>GST</strong></td><td class="right">₹${gst}</td></tr><tr><td><strong>Total</strong></td><td class="right"><strong>₹${total}</strong></td></tr></tbody></table>
          </div>
        </div>
        <script>window.print()</script>
      </body>
    </html>`;
  const win = window.open("", "_blank");
  win?.document.write(invoiceHtml);
  win?.document.close();
};

const pdfHref = (row = {}, field = "pdfFiles") =>
  row[`${field}Url`] || row.pdfFilesUrl || row.pdfUrl || row.fileUrl || row.url || "";

const ActionButtons = ({ slug, actions, row, onDelete, onStatus }) => (
  <div className="rti-action-buttons" onClick={(event) => event.stopPropagation()}>
    {actions.includes("generatePdf") && (
      <a href={pdfHref(row) || "#"} target="_blank" rel="noreferrer" className={`btn btn-secondary shadow btn-xs sharp ${pdfHref(row) ? "" : "disabled"}`} aria-disabled={!pdfHref(row)}>
        <i className="fa fa-file-pdf" />
      </a>
    )}
    {actions.includes("view") && (
      <Link to={`/admin/${slug}/view`} className="btn btn-info shadow btn-xs sharp" onClick={() => setActiveRecord(slug, row)}>
        <i className="fa fa-eye" />
      </Link>
    )}
    {actions.includes("update") && (
      <Link to={`/admin/${slug}/update`} className="btn btn-primary shadow btn-xs sharp" onClick={() => setActiveRecord(slug, row)}>
        <i className="fas fa-pen" />
      </Link>
    )}
    {actions.includes("invoice") && (
      <button type="button" onClick={() => openWithdrawalInvoice(row)} className="btn btn-secondary shadow btn-xs sharp">
        <i className="fa fa-download" />
      </button>
    )}
    {actions.includes("send") && (
      <button
        type="button"
        onClick={() => navigator.share?.({ title: "News Notification", text: "Notification sent" })}
        className="btn btn-success shadow btn-xs sharp"
      >
        <i className="fa fa-paper-plane" />
      </button>
    )}
    {actions.includes("status") && (
      <button type="button" onClick={() => onStatus(row)} className={`btn shadow btn-xs sharp ${isPositiveStatus(row.status || "Active") ? "btn-success" : "btn-danger"}`}>
        <i className={`fa ${isPositiveStatus(row.status || "Active") ? "fa-toggle-on" : "fa-toggle-off"}`} />
      </button>
    )}
    {actions.includes("delete") && (
      <button type="button" onClick={() => onDelete(row)} className="btn btn-danger shadow btn-xs sharp">
        <i className="fa fa-trash" />
      </button>
    )}
  </div>
);

const UserAvatar = ({ src, fallbackSrc, name, className = "" }) => {
  const [failedSources, setFailedSources] = useState({});
  const initials = String(name || "User")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "U";
  const image = [src, fallbackSrc].find((candidate) => candidate && candidate !== profile && !failedSources[candidate]);

  return (
    <span className={`rti-user-avatar ${className}`} aria-label={name ? `${name} profile image` : "User profile image"}>
      {image ? (
        <img src={image} alt={name || "User profile"} onError={() => setFailedSources((current) => ({ ...current, [image]: true }))} />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
};

const openLoadedAvatar = (event, onImage) => {
  event.stopPropagation();
  const image = event.currentTarget.querySelector("img");
  if (image?.naturalWidth) onImage(image.currentSrc || image.src);
};

const CellValue = ({ field, row, slug, onImage }) => {
  if (field === "profileImage") {
    const image = row.image || resolveUserImageUrl(row.profile_image);
    return (
      <button type="button" className="rti-image-button" onClick={(event) => openLoadedAvatar(event, onImage)} disabled={!image}>
        <UserAvatar src={image} fallbackSrc={row.imageFallback} name={row.name} />
      </button>
    );
  }
  if (field === "imageThumb") {
    return <button type="button" className="rti-image-button" onClick={() => onImage(row.image || row.profile_image || profile)}><img src={row.image || row.profile_image || profile} alt={row.product} className="rounded" width="44" height="34" /></button>;
  }
  if (field === "productImage") {
    return <button type="button" className="rti-image-button" onClick={() => onImage(row.productImage || row.image || profile)}><img src={row.productImage || row.image || profile} alt={row.productName || "Product"} className="rounded" width="44" height="34" /></button>;
  }
  if (field === "status") return statusBadge(row.status);
  if (field === "pdfFiles") {
    const href = pdfHref(row, field);
    return (
      <a href={href || "#"} target="_blank" rel="noreferrer" className={href ? "text-primary" : "text-muted"} onClick={(event) => event.stopPropagation()} aria-disabled={!href}>
        <i className="fa fa-file-pdf me-1" />
        {row.pdfFiles}
      </a>
    );
  }
  const fallbackValue = field === "name" ? [row.firstname, row.lastname].filter(Boolean).join(" ").trim() || row.username || "" : "";
  const value = row[field] === 0 ? 0 : row[field] || fallbackValue || "-";
  const text = formatDisplayDate(value) || value;
  if (typeof text === "string" && text.length > 24) {
    return (
      <Link to={`/admin/${slug}/view`} className="rti-truncate-link" title={text} onClick={() => setActiveRecord(slug, row)}>
        {text}
      </Link>
    );
  }
  return text;
};

const ConfirmModal = ({ show, title, message, intent = "status", confirmText = "Yes", onHide, onConfirm }) => (
  <>
    <style>{`
      .rti-glass-confirm-modal {
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      .rti-glass-confirm-modal .modal-dialog {
        max-width: 24rem;
      }
      .rti-glass-confirm-modal .modal-content {
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.8);
        box-shadow: 0 25px 50px rgba(0, 0, 0, 0.15);
        border-radius: 20px;
      }
      .rti-glass-confirm-modal .modal-header {
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0.3) 100%);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.6);
        border-bottom: none;
        border-radius: 20px 20px 0 0;
        padding: 1.5rem;
        text-align: center;
      }
      .rti-glass-confirm-modal .modal-header.bg-danger {
        background: linear-gradient(135deg, rgba(220, 53, 69, 0.7) 0%, rgba(220, 53, 69, 0.5) 100%);
      }
      .rti-glass-confirm-modal .modal-header.bg-primary {
        background: linear-gradient(135deg, rgba(0, 123, 255, 0.7) 0%, rgba(0, 123, 255, 0.5) 100%);
      }
      .rti-glass-confirm-modal .modal-body {
        background: transparent;
        text-align: center;
        padding: 2rem 1.5rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100px;
      }
      .rti-glass-confirm-modal .modal-body::before {
        content: '';
        display: block;
        width: 60px;
        height: 60px;
        margin-bottom: 1rem;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .rti-glass-confirm-modal .modal-body p {
        font-size: 1rem;
        color: #333;
        margin: 0;
        font-weight: 500;
      }
      .rti-glass-confirm-modal .modal-footer {
        background: transparent;
        border: none;
        text-align: center;
        justify-content: center;
        gap: 1rem;
        padding: 1.5rem;
      }
      .rti-glass-confirm-modal .btn {
        min-width: 100px;
        font-weight: 500;
        border-radius: 10px;
        border: none;
      }
      .rti-glass-confirm-modal .btn-light {
        background: rgba(255, 255, 255, 0.8);
        color: #333;
        transition: all 0.3s ease;
      }
      .rti-glass-confirm-modal .btn-light:hover {
        background: rgba(255, 255, 255, 0.95);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
      }
      .rti-glass-confirm-modal .btn-primary {
        background: linear-gradient(135deg, #007bff 0%, #0056b3 100%);
        box-shadow: 0 8px 20px rgba(0, 123, 255, 0.3);
      }
      .rti-glass-confirm-modal .btn-primary:hover {
        box-shadow: 0 12px 30px rgba(0, 123, 255, 0.4);
      }
      .rti-glass-confirm-modal .btn-danger {
        background: linear-gradient(135deg, #dc3545 0%, #c82333 100%);
        box-shadow: 0 8px 20px rgba(220, 53, 69, 0.3);
      }
      .rti-glass-confirm-modal .btn-danger:hover {
        box-shadow: 0 12px 30px rgba(220, 53, 69, 0.4);
      }
      .rti-glass-confirm-modal .btn-close {
        background-color: rgba(0, 0, 0, 0.3);
      }
    `}</style>
    <Modal show={show} onHide={onHide} centered backdrop="static" keyboard={false} size="sm" contentClassName="rti-glass-confirm-modal">
      <Modal.Header closeButton className={intent === "delete" ? "bg-danger text-white border-0" : "bg-primary text-white border-0"} style={{ textAlign: "center" }}>
        <Modal.Title className="w-100 text-center">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body className="text-center" style={{ textAlign: "center" }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: '1rem' }}>
          {intent === "delete" ? (
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(220, 53, 69, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="fa fa-trash text-danger" style={{ fontSize: '1.5rem' }} />
            </div>
          ) : (
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(0, 123, 255, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="fa fa-info-circle text-primary" style={{ fontSize: '1.5rem' }} />
            </div>
          )}
        </div>
        <p className="mb-0">{message}</p>
      </Modal.Body>
      <Modal.Footer className="justify-content-center text-center" style={{ justifyContent: "center", textAlign: "center", gap: '1rem' }}>
        <button type="button" className="btn btn-light" onClick={onHide}>No</button>
        <button type="button" className={`btn ${intent === "delete" ? "btn-danger" : "btn-primary"}`} onClick={() => {
          onConfirm();
          onHide();
        }}>{confirmText}</button>
      </Modal.Footer>
    </Modal>
  </>
);

const ImageModal = ({ image, onHide }) => (
  <Modal show={Boolean(image)} onHide={onHide} centered>
    <Modal.Body className="text-center">
      <img src={image} alt="Preview" className="rti-preview-image" />
    </Modal.Body>
  </Modal>
);

export const ModuleList = ({ slug }) => {
  const config = getConfig(slug);
  const navigate = useNavigate();
  const serverPagination = slug === "wallets" || slug === "withdrawal";
  const [moduleRows, setModuleRows] = useState(() => serverPagination || usesServerModuleRows(slug) || ["network", "user-profile"].includes(slug) ? [] : getRows(slug));
  const [filters, setFilters] = useState({
    search: "",
    profileId: "",
    name: "",
    phone: "",
    status: "",
    userType: "",
    subject: "",
    difficulty: "",
    category: "",
    correctAnswer: "",
    filterStatus: "",
    id: "",
    userId: "",
    username: "",
    transactionId: "",
    amount: "",
    orderId: "",
    title: "",
    author: "",
    role: "",
    state: "",
    adId: "",
    product: "",
    officeName: "",
    email: "",
    publishDate: "",
    dateFilter: "",
    testType: "",
    taluka: "",
    district: "",
  });
  const [cardFilter, setCardFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [serverPages, setServerPages] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [ledgerLoadFailed, setLedgerLoadFailed] = useState(false);
  const [deleteRow, setDeleteRow] = useState(null);
  const [statusRow, setStatusRow] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [isLoading, setIsLoading] = useState(LIVE_API_SLUGS.includes(slug));
  const [dashboardStats, setDashboardStats] = useState(null);
  const [toast, setToast] = useState(() => {
    const message = sessionStorage.getItem("moduleToast");
    if (message) {
      sessionStorage.removeItem("moduleToast");
    }
    return message || "";
  });

  useEffect(() => {
    const persistedToast = sessionStorage.getItem("moduleToast");
    if (persistedToast) {
      sessionStorage.removeItem("moduleToast");
      setToast((currentToast) => currentToast === persistedToast ? currentToast : persistedToast);
    }
  }, [slug]);

  useEffect(() => {
    if (!USER_API_SLUGS.includes(slug)) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setIsLoading(true);
    });
    loadUsersFromApi(slug)
      .then(({ rows: apiRows, stats }) => {
        if (!active) return;
        const combinedRows = slug === "user-profile"
          ? apiRows
          : mergeRowsByKey(apiRows, getRows(dataSlug(slug)));
        if (combinedRows.length || slug === "user-profile") {
          setModuleRows(combinedRows);
          saveStoredRows(dataSlug(slug), combinedRows);
        }
        if (stats) setDashboardStats(stats);
      })
      .catch((error) => {
        if (active) setToast(apiMessage(error, "Unable to load data from server"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!moduleApi[slug]?.index) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setIsLoading(true);
    });
    loadModuleFromApi(slug)
      .then((apiRows) => {
        if (!active) return;
        let combinedRows = apiRows;
        if (!usesServerModuleRows(slug)) {
          const currentRows = getRows(slug);
          const deletedNewspapers = slug === "e-paper" ? new Set(getDeletedKeys(slug)) : null;
          combinedRows = deletedNewspapers
            ? mergeRowsByKey(currentRows.filter((row) => row._local), apiRows.filter((row) => !deletedNewspapers.has(rowKey(row))))
            : mergeRowsByKey(currentRows, apiRows);
        }
        if (combinedRows.length || slug === "e-paper" || usesServerModuleRows(slug)) {
          setModuleRows(combinedRows);
          saveStoredRows(slug, combinedRows);
        }
      })
      .catch((error) => {
        if (active) setToast(apiMessage(error, "Unable to load data from server"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const serverPage = serverPagination ? page : 1;
  const ledgerUserId = serverPagination ? filters.userId.trim() : "";
  const emptyMessage = slug === "withdrawal" && !ledgerUserId
    ? "Enter a User ID to load withdrawals."
    : ledgerLoadFailed ? "Unable to load records" : "No records found";

  useEffect(() => {
    if (slug !== "network" && !serverPagination) return;
    const controller = new AbortController();
    const isWithdrawal = slug === "withdrawal";
    const params = serverPagination ? { page: serverPage, per_page: 10, user_id: ledgerUserId || undefined } : undefined;
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLedgerLoadFailed(false);
      if (isWithdrawal && !ledgerUserId) {
        setModuleRows([]);
        setServerPages(1);
        setIsLoading(false);
      } else {
        if (isWithdrawal) setModuleRows([]);
        setIsLoading(true);
      }
    });
    if (isWithdrawal && !ledgerUserId) return () => controller.abort();
    const path = isWithdrawal ? "/withdrawals" : serverPagination ? "/wallet-transactions" : "/referrals";
    apiClient.get(path, { params, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const records = serverPagination ? data.data : data.referrals;
        if (!Array.isArray(records)) throw new Error("Unexpected API response.");
        if (serverPagination) {
          const lastPage = Math.max(1, data.meta?.last_page || 1);
          setServerPages(lastPage);
          if (serverPage > lastPage) setPage(lastPage);
        }
        const rows = records.map((row) => isWithdrawal ? {
          id: row.id,
          transactionId: row.request_code || row.id,
          userId: row.user?.id,
          amount: row.amount,
          fee: row.fee,
          tdsAmount: row.tds_amount,
          netAmount: row.net_amount,
          paymentMethod: row.method,
          status: row.status,
          paidAt: formatDisplayDate(row.paid_at),
        } : serverPagination ? {
          id: row.id,
          transactionId: row.id,
          userId: row.user?.id,
          name: [row.user?.firstname, row.user?.lastname].filter(Boolean).join(" ").trim() || row.user?.id,
          amount: row.amount,
          source: row.type,
          balanceAfter: row.balance_after?.withdrawable,
          createdAt: formatDisplayDate(row.created_at),
        } : {
          id: row.id,
          userId: row.user?.id,
          username: [row.user?.firstname, row.user?.lastname].filter(Boolean).join(" "),
          level: row.level,
          amount: row.amount,
          status: normalizeStatus(String(row.status ?? "")),
          createdDate: formatDisplayDate(row.created_at),
        });
        saveStoredRows(slug, rows);
        setModuleRows(rows);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setModuleRows([]);
        setLedgerLoadFailed(true);
        setToast(apiMessage(error, "Unable to load data from server"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [slug, serverPagination, serverPage, ledgerUserId, refreshVersion]);

  const filteredRows = useMemo(() => {
    const sourceRows = [...moduleRows];
    return sourceRows.filter((row) => {
      const haystack = Object.values(row).join(" ").toLowerCase();
      const dateHaystack = Object.values(row).map((value) => formatDisplayDate(value) || value).join(" ").toLowerCase();
      if (cardFilter === "active" && row.status !== "Active") return false;
      if (cardFilter === "inactive" && row.status !== "Inactive") return false;
      if (
        cardFilter === "premium" &&
        row.userType !== "Premium" &&
        row.planName !== "Premium" &&
        row.subscriptionStatus !== "Active"
      ) return false;
      if (cardFilter === "new" && !String(row.createdDate || row.createdAt || "").includes("13 May 2026")) return false;
      if (filters.search && !haystack.includes(filters.search.toLowerCase())) return false;
      if (filters.dateFilter) {
        const formattedDate = formatDisplayDate(filters.dateFilter).toLowerCase();
        if (!haystack.includes(formattedDate) && !dateHaystack.includes(formattedDate) && !haystack.includes(filters.dateFilter.toLowerCase())) return false;
      }
      if (filters.profileId && !String(row.profileId || "").toLowerCase().includes(filters.profileId.toLowerCase())) return false;
      if (filters.name && !String(row.name || row.username || "").toLowerCase().includes(filters.name.toLowerCase())) return false;
      if (filters.phone && !String(row.phone || row.mobileNumber || "").includes(filters.phone)) return false;
      if (filters.status && row.status !== filters.status) return false;
      if (filters.filterStatus && row.status !== filters.filterStatus) return false;
      if (filters.userType && row.userType !== filters.userType) return false;
      if (filters.subject && row.subject !== filters.subject) return false;
      if (filters.difficulty && row.difficulty !== filters.difficulty) return false;
      if (filters.category && row.category !== filters.category) return false;
      if (filters.correctAnswer && row.correctAnswer !== filters.correctAnswer && !(row.questions || []).some((question) => question.correctAnswer === filters.correctAnswer)) return false;
      const directFilters = ["id", "userId", "username", "transactionId", "amount", "orderId", "title", "author", "role", "state", "district", "taluka", "adId", "product", "officeName", "email", "publishDate", "testType"];
      if (directFilters.some((field) => {
        if (serverPagination && field === "userId") return false;
        return filters[field] && !String(row[field] || "").toLowerCase().includes(filters[field].toLowerCase());
      })) return false;
      return true;
    });
  }, [cardFilter, moduleRows, filters, serverPagination]);

  const totalPages = serverPagination ? serverPages : Math.max(1, Math.ceil(filteredRows.length / 10));
  const pageWindowSize = 5;
  const clampedPage = Math.min(Math.max(page, 1), totalPages);
  const windowStart = Math.max(1, Math.min(clampedPage, totalPages - pageWindowSize + 1));
  const paginationPages = Array.from({ length: Math.min(pageWindowSize, totalPages - windowStart + 1) }, (_, index) => windowStart + index);
  const pageRows = useMemo(
    () => serverPagination ? filteredRows : filteredRows.slice((clampedPage - 1) * 10, clampedPage * 10),
    [filteredRows, clampedPage, serverPagination]
  );

  const rows = pageRows;
  const onFilterChange = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  };
  const resetFilters = () => {
    setFilters((current) => Object.fromEntries(Object.keys(current).map((key) => [key, ""])));
    setPage(1);
  };
  const openRowView = (row) => {
    if (!config.actions?.includes("view")) return;
    setActiveRecord(slug, row);
    navigate(`/admin/${slug}/view`);
  };

  const addLabel =
    slug === "user-profile" ? "Add User" :
      slug === "news" ? "Add News" :
        slug === "advertisement" ? "Add Advertisement" :
          slug === "ecommerce-subscription" ? "Add Plan" :
            slug === "ads-subscription" ? "Add Plan" :
              slug === "offices-addresses" ? "Add Office Address" :
                slug === "e-paper" ? "Add E-Paper" :
                  slug === "subscription-plan" ? "Add Subscription" :
                    slug === "quiz" ? "Add Quiz" :
                      slug === "news-notification" ? "Add Notification" :
                        "Add";

  const liveStats = useMemo(() => {
    if (slug === "user-profile") {
      const activeCount = moduleRows.filter((row) => row.status === "Active").length;
      const inactiveCount = moduleRows.filter((row) => row.status === "Inactive").length;
      return [
        ["Total Users", moduleRows.length, "fa-users", "primary", "all"],
        ["Active Users", activeCount, "fa-user-check", "success", "active"],
        ["Inactive Users", inactiveCount, "fa-user-xmark", "danger", "inactive"],
      ];
    }
    if (slug !== "dashboard" || !config.stats) return config.stats;
    return config.stats.map(([label, , icon, color, key]) => {
      const apiCount = dashboardStats?.[key];
      const count = apiCount !== null && apiCount !== undefined
        ? apiCount
        : key === "all"
          ? moduleRows.length
          : key === "active"
            ? moduleRows.filter((row) => row.status === "Active").length
            : key === "inactive"
              ? moduleRows.filter((row) => row.status === "Inactive").length
              : key === "premium"
                ? moduleRows.filter((row) => (
                  row.userType === "Premium" ||
                  row.planName === "Premium" ||
                  row.subscriptionStatus === "Active"
                )).length
                : 0;
      return [label, String(count), icon, color, key];
    });
  }, [config.stats, dashboardStats, moduleRows, slug]);

  return (
    <div className="row">
      <div className="col-12">
        <PageHeading title={config.title} icon={slug === "user-profile" ? "fa-solid fa-user-group" : undefined} description={slug === "user-profile" ? "Manage user accounts and access." : undefined} />
      </div>
      <AppToast show={Boolean(toast)} message={toast} onClose={() => setToast("")} />
      {liveStats && <DashboardCards stats={liveStats} selected={cardFilter} onSelect={setCardFilter} showProgress={slug !== "user-profile"} />}
      <div className="col-12">
        <div className={`card rti-module-table-card ${slug === "user-profile" ? "rti-user-profile-list" : ""}`}>
          <div className="card-header d-flex align-items-center justify-content-between flex-wrap gap-2">
            <h4 className="card-title mb-0 rti-table-title-tab">{config.title} List</h4>
            <div className="rti-table-header-actions">
              <FilterBar filters={slug === "user-profile" ? config.filters.filter((filter) => filter !== "search") : config.filters} values={filters} onChange={onFilterChange} onReset={resetFilters} slug={slug} />
              {config.add && (
                <Link to={`/admin/${slug}/add`} className="btn btn-primary btn-sm">
                  <i className="fa fa-plus me-2" />
                  {addLabel}
                </Link>
              )}
            </div>
          </div>
          <div className="card-body">
            {slug === "user-profile" && (
              <label className="rti-profile-search">
                <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                <input type="search" value={filters.search} onChange={(event) => onFilterChange("search", event.target.value)} placeholder="Search by name, profile ID or phone number" aria-label="Search users" />
              </label>
            )}
            <div className="table-responsive rti-desktop-table">
              <table className="table table-responsive-md">
                <thead>
                  <tr>
                    {config.columns.map(([, label]) => (
                      <th key={label}>{label}</th>
                    ))}
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && (
                    <tr>
                      <td colSpan={config.columns.length + 1} className="text-center py-4">
                        <span className="spinner-border spinner-border-sm me-2" />
                        Loading...
                      </td>
                    </tr>
                  )}
                  {!isLoading && !rows.length && (
                    <tr>
                      <td colSpan={config.columns.length + 1} className="text-center py-4">{emptyMessage}</td>
                    </tr>
                  )}
                  {rows.map((row, rowIndex) => {
                    const displayRow = { ...row, sr: (clampedPage - 1) * 10 + rowIndex + 1 };
                    return (
                    <tr 
  key={`${slug}-${row.sr || row.id || rowIndex}-${rowIndex}`} className="rti-clickable-row"  onClick={() => openRowView(row)}>
                        {config.columns.map(([field]) => (
                          <td key={field}>
                            <CellValue field={field} row={displayRow} slug={slug} onImage={setImagePreview} />
                          </td>
                        ))}
                        <td>
                          <ActionButtons slug={slug} actions={config.actions} row={row} onDelete={setDeleteRow} onStatus={setStatusRow} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="rti-mobile-table">
              {isLoading && (
                <div className="text-center py-4">
                  <span className="spinner-border spinner-border-sm me-2" />
                  Loading...
                </div>
              )}
              {!isLoading && !rows.length && <div className="text-center py-4">{emptyMessage}</div>}
              {!isLoading && rows.map((row, rowIndex) => (
                <div className="card border mb-2 rti-clickable-row" key={`mobile-${slug}-${row.sr || row.id || rowIndex}-${rowIndex}`} onClick={() => openRowView(row)}>
                  <div className="card-body">
                    <div className="d-flex justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-3">
                        {slug === "user-profile" && <UserAvatar src={row.image} fallbackSrc={row.imageFallback} name={row.name} className="rti-user-avatar--mobile" />}
                        <strong>{mobilePrimaryText(row)}</strong>
                      </div>
                      {row.status && statusBadge(row.status)}
                    </div>
                    <p className="mb-1">{mobileSecondaryText(row) || row.id || "-"}</p>
                    <p className="mb-3">{mobileMetaText(row) || "-"}</p>
                    <ActionButtons slug={slug} actions={config.actions} row={row} onDelete={setDeleteRow} onStatus={setStatusRow} />
                  </div>
                </div>
              ))}
            </div>
            <nav className="mt-3 d-flex justify-content-center">
              <ul className="pagination pagination-sm mb-0">
                <li className={`page-item ${page === 1 ? "disabled" : ""}`}>
                  <button className="page-link" type="button" onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
                </li>
                {windowStart > 1 && (
                  <>
                    <li className="page-item">
                      <button className="page-link" type="button" onClick={() => setPage(1)}>1</button>
                    </li>
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  </>
                )}
                {paginationPages.map((pageNumber) => (
                  <li className={`page-item ${page === pageNumber ? "active" : ""}`} key={pageNumber}>
                    <button className="page-link" type="button" onClick={() => setPage(pageNumber)}>{pageNumber}</button>
                  </li>
                ))}
                {paginationPages[paginationPages.length - 1] < totalPages && (
                  <>
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                    <li className="page-item">
                      <button className="page-link" type="button" onClick={() => setPage(totalPages)}>{totalPages}</button>
                    </li>
                  </>
                )}
                <li className={`page-item ${page === totalPages ? "disabled" : ""}`}>
                  <button className="page-link" type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next</button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </div>
      <ConfirmModal
        show={Boolean(deleteRow)}
        title="Delete Confirmation"
        row={deleteRow}
        intent="delete"
        message={`Are you sure you want to delete ${pickRecordTitle(deleteRow)}?`}
        confirmText="Delete"
        variant="danger"
        onHide={() => setDeleteRow(null)}
        onConfirm={async () => {
          const rowToDelete = deleteRow;
          try {
            if (slug === "user-profile" || slug === "dashboard") {
              await deleteUserFromApi(rowToDelete);
            } else if (MODULE_API_SLUGS.includes(slug)) {
              await deleteModuleFromApi(slug, rowToDelete);
            }
            const deletedKey = resolveRecordIdentifier(rowToDelete);
            setModuleRows((currentRows) => {
              const nextRows = currentRows.filter((item) => resolveRecordIdentifier(item) !== deletedKey);
              saveStoredRows(slug, nextRows);
              return nextRows;
            });
            saveDeletedKeys(slug, Array.from(new Set([...getDeletedKeys(slug), deletedKey])));
            sessionStorage.removeItem(activeRecordKey(slug));
            setDeleteRow(null);
            if (serverPagination) setRefreshVersion((value) => value + 1);
            setToast(`${pickRecordTitle(rowToDelete)} deleted successfully`);
          } catch (error) {
            setDeleteRow(null);
            setToast(apiMessage(error, "Delete failed. Please check server response."));
          }
        }}
      />
      <ConfirmModal
        show={Boolean(statusRow)}
        title="Status Confirmation"
        row={statusRow}
        message={`Do you want to change ${pickRecordTitle(statusRow)} from ${statusRow?.status || "Active"} to ${nextStatusForSlug(slug, statusRow?.status || "Active")}?`}
        confirmText="Yes"
        onHide={() => setStatusRow(null)}
        onConfirm={async () => {
          const rowToUpdate = statusRow;
          let nextStatus = nextStatusForSlug(slug, rowToUpdate?.status || "Active");
          logStatusChange(rowToUpdate, nextStatus);
          try {
            if (slug === "user-profile" || slug === "dashboard") {
              await updateUserStatusInApi(rowToUpdate, nextStatus);
            } else if (MODULE_API_SLUGS.includes(slug)) {
              nextStatus = (await updateModuleStatusInApi(slug, rowToUpdate, nextStatus)) ?? nextStatus;
            }
            setModuleRows((currentRows) => {
              const nextRows = currentRows.map((item) => resolveRecordIdentifier(item) === resolveRecordIdentifier(rowToUpdate) ? { ...item, status: nextStatus } : item);
              saveStoredRows(slug, nextRows);
              return nextRows;
            });
            setStatusRow(null);
            setToast(`${pickRecordTitle(rowToUpdate)} status updated successfully`);
          } catch (error) {
            setStatusRow(null);
            setToast(apiMessage(error, "Status update failed. Please check server response."));
          }
        }}
      />
      <ImageModal image={imagePreview} onHide={() => setImagePreview("")} />
    </div>
  );
};

const DetailGrid = ({ fields, row, onStatus }) => (
  <div className="row">
    {fields.map((field) => (
      <div className={field === "description" || field === "bio" || field === "message" ? "col-12" : "col-xl-6"} key={field}>
        <div className="border-bottom py-3">
          <small className="text-muted d-block">{labels[field] || field}</small>
          <strong>
            {field === "status" ? <StatusToggle status={row[field] || "Active"} onClick={onStatus} /> : field === "pdfFiles" || field.toLowerCase().includes("pdf") ? (
              <a href={pdfHref(row, field) || "#"} target="_blank" rel="noreferrer" aria-disabled={!pdfHref(row, field)}>
                <i className="fa fa-file-pdf me-1" />
                {row[field] || labels[field]}
              </a>
            ) : field === "mediaFile" && row.mediaFileUrl ? (
              <a href={row.mediaFileUrl} target="_blank" rel="noreferrer">
                <i className="fa fa-paperclip me-1" />
                {row[field] || labels[field]}
              </a>
            ) : field === "productImage" ? (
              <img src={row.productImage || row.image || profile} alt={row.productName || "Product"} className="rti-detail-image" />
            ) : field === "profile_image" ? (
              <UserAvatar src={row.image || resolveUserImageUrl(row.profile_image)} name={row.name || row.username} className="rti-user-avatar--detail" />
            ) : field === "bio" || (field === "description" && row.bio) ? (
              <span><strong>Bio:-</strong> {row.bio || row[field] || "-"}</span>
            ) : (
              row[field] === 0 ? 0 : row[field] || "-"
            )}
          </strong>
        </div>
      </div>
    ))}
  </div>
);

const ProfileDetailLayout = ({ row, config, onImage, onStatus, userProfile = false }) => {
  const displayName = row.name || [row.firstname, row.lastname].filter(Boolean).join(" ").trim() || row.username || "User";
  const detailFields = config.profileView ? config.details.filter((field) => !["firstname", "lastname", "profile_image"].includes(field)) : config.details;
  const image = row.image || resolveUserImageUrl(row.profile_image);

  return (
    <div className={`card rti-profile-details-card ${userProfile ? "rti-user-profile-details-card" : ""}`}>
      <div className="card-header d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div className="d-flex align-items-center gap-3">
          <div>
            <button type="button" className="rti-image-button" onClick={(event) => openLoadedAvatar(event, onImage)} disabled={!image}>
              <UserAvatar src={image} fallbackSrc={row.imageFallback} name={displayName} className="rti-profile-detail-avatar" />
            </button>
          </div>
          <div>
            <h4 className="card-title mb-1">{displayName}</h4>
            <p className="mb-0 text-muted">{row.profileId || row.userId}</p>
          </div>
        </div>
      </div>
      <div className="card-body">
        <DetailGrid fields={detailFields} row={row} onStatus={onStatus} />
        {config.profileView && (
          <div className="row mt-3">
            <div className="col-xl-6">
              <h5>Subscription Plan</h5>
              <p><strong>Plan Name:</strong> {row.planName}</p>
              <p><strong>Days:</strong> {row.days || "-"}</p>
              <p><strong>Status:</strong> {statusBadge(row.subscriptionStatus)}</p>
            </div>
            {(row.userIdPdfUrl || row.certificatePdfUrl || row.appointmentLetterPdfUrl) && <div className="col-xl-6">
              <h5>Documents</h5>
              <div className="d-flex flex-wrap gap-2">
                {[
                  ["User ID PDF", row.userIdPdfUrl],
                  ["Certification PDF", row.certificatePdfUrl],
                  ["Appointment Letter PDF", row.appointmentLetterPdfUrl],
                ].filter(([, href]) => href).map(([doc, href]) => (
                  <a href={href} target="_blank" rel="noreferrer" className="btn btn-outline-primary btn-sm" key={doc}>
                    <i className="fa fa-file-pdf me-2" />
                    {doc}
                  </a>
                ))}
              </div>
            </div>}
            <div className="col-12 mt-3">
              <p className="mb-0 text-dark"><strong>Bio:-</strong> {row.bio || "-"}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const WithdrawalInvoice = ({ row }) => (
  <div className="card rti-invoice mb-4">
    <div className="card-body">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 border-bottom pb-3 mb-3">
        <div className="d-flex align-items-center gap-3">
          <img src={profile} alt="RTI Bharati Mahiti Adhikar" />
          <div>
            <h4 className="mb-1">RTI Bharati Mahiti Adhikar</h4>
            <p className="mb-0 text-muted">Withdrawal Invoice</p>
          </div>
        </div>
        <strong>{row.transactionId}</strong>
      </div>
      <DetailGrid fields={["userId", "orderId", "transactionId", "amount", "gstAmount", "totalAmount", "paymentMethod", "status", "paidAt"]} row={row} />
    </div>
  </div>
);

const QuizDetail = ({ row, editable = false, onStatus }) => {
  const [expanded, setExpanded] = useState(false);
  const questions = row.questions?.length ? row.questions : [{
    question: row.question,
    marks: row.marks,
    optionA: row.optionA,
    optionB: row.optionB,
    optionC: row.optionC,
    optionD: row.optionD,
    correctAnswer: row.correctAnswer,
    explanation: row.explanation,
  }];
  const visibleQuestions = expanded ? questions : questions.slice(0, 1);

  return (
    <div className="card rti-quiz-view">
      <div className="card-header">
        <h4 className="card-title mb-0">Questions</h4>
      </div>
      <div className="card-body">
        <div className="row mb-3">
          <div className="col-md-3"><strong>Subject:</strong> {row.subject || "-"}</div>
          <div className="col-md-3"><strong>Difficulty:</strong> {row.difficulty || "-"}</div>
          <div className="col-md-3"><strong>Test Type:</strong> {row.testType || "-"}</div>
          <div className="col-md-3"><strong>Status:</strong> <StatusToggle status={row.status || "Active"} onClick={onStatus} /></div>
        </div>
        {visibleQuestions.map((question, index) => (
          <div className="rti-question-card" key={`${question.question}-${index}`}>
            <div className="d-flex align-items-start justify-content-between gap-3">
              <h5 className="mb-3">Q{index + 1}. {question.question || "-"}</h5>
              <span className="badge light badge-primary">{question.marks || 0} Marks</span>
            </div>
            <div className="row g-2">
              {["optionA", "optionB", "optionC", "optionD"].map((optionKey, optionIndex) => {
                const optionLetter = ["A", "B", "C", "D"][optionIndex];
                const isCorrect = question.correctAnswer === optionLetter;
                return (
                  <div className="col-md-6" key={optionKey}>
                    <div className={`rti-option ${isCorrect ? "is-correct" : ""}`}>
                      <strong>{optionLetter}.</strong> {question[optionKey] || "-"}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mb-0 mt-3"><strong>Explanation:</strong> {question.explanation || "-"}</p>
            {editable && (
              <div className="mt-3 d-flex gap-2">
                <Link to="/admin/quiz/update" className="btn btn-primary btn-sm"><i className="fa fa-pen me-1" />Edit</Link>
                <Link to="/admin/quiz/deleted" className="btn btn-danger btn-sm"><i className="fa fa-trash me-1" />Delete</Link>
              </div>
            )}
          </div>
        ))}
        {questions.length > 1 && (
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setExpanded((value) => !value)}>
            {expanded ? "View Less" : `View More (${questions.length - 1})`}
          </button>
        )}
      </div>
    </div>
  );
};

export const ModuleView = ({ slug }) => {
  const config = getConfig(slug);
  const [row, setRow] = useState(() => activeRow(slug));
  const [imagePreview, setImagePreview] = useState("");
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (USER_API_SLUGS.includes(slug) && row.id) {
      const controller = new AbortController();
      apiClient.get(endpoint(API.USERS_SHOW, row), { signal: controller.signal })
        .then(({ data }) => {
          if (controller.signal.aborted || !data?.user) return;
          setRow((current) => normalizeUserRow({ ...current, ...data.user, image: data.user.profile_image ? current.image : "" }));
        })
        .catch((error) => {
          if (!controller.signal.aborted) setToast(apiMessage(error, "Unable to load user details from server"));
        });
      return () => controller.abort();
    }
    if (!moduleApi[slug]?.show || !rowKey(row)) return;
    let active = true;
    showModuleFromApi(slug, row)
      .then((apiRow) => {
        if (!active) return;
        setRow(apiRow);
        updateStoredRow(slug, apiRow);
        sessionStorage.setItem(activeRecordKey(slug), rowKey(apiRow));
      })
      .catch((error) => {
        if (active) setToast(apiMessage(error, "Unable to load details from server"));
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <>
      <AppToast show={Boolean(toast)} message={toast} onClose={() => setToast("")} />
      <div className="d-flex align-items-center gap-3 flex-wrap mb-4">
        <Link to={`/admin/${slug}`} className="btn btn-light">
          <i className="fa fa-arrow-left me-2" />
          Back
        </Link>
        {slug !== "user-profile" && <h3 className="mb-0">{config.title} Details</h3>}
      </div>
      {slug === "quiz" ? (
        <QuizDetail row={row} onStatus={() => setConfirmStatus(true)} />
      ) : config.profileView || slug === "network" ? (
        <ProfileDetailLayout row={row} config={config} onImage={setImagePreview} onStatus={() => setConfirmStatus(true)} userProfile={slug === "user-profile"} />
      ) : (
        <>
          <div className="card">
            <div className="card-header d-flex justify-content-between">
              <h4 className="card-title mb-0">{config.title} Details</h4>
              {config.actions.includes("invoice") && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openWithdrawalInvoice(row)}>
                  <i className="fa fa-download me-1" />
                  Download Invoice
                </button>
              )}
            </div>
            <div className="card-body">
              {(row.image || row.profile_image) && (
                <button type="button" className="rti-image-button mb-3" onClick={() => setImagePreview(row.image || row.profile_image || profile)}>
                  <img src={row.image || row.profile_image || profile} alt={pickRecordTitle(row)} className="rti-detail-image" />
                </button>
              )}
              <DetailGrid fields={config.details} row={row} onStatus={() => setConfirmStatus(true)} />
            </div>
          </div>
        </>
      )}
      <ConfirmModal
        show={confirmStatus}
        title="Status Confirmation"
        row={row}
        message={`Do you want to change ${pickRecordTitle(row)} from ${row.status || "Active"} to ${nextStatusForSlug(slug, row.status || "Active")}?`}
        onHide={() => setConfirmStatus(false)}
        onConfirm={async () => {
          let nextStatus = nextStatusForSlug(slug, row.status || "Active");
          logStatusChange(row, nextStatus);
          try {
            if (slug === "user-profile" || slug === "dashboard") {
              await updateUserStatusInApi(row, nextStatus);
            } else if (MODULE_API_SLUGS.includes(slug)) {
              nextStatus = (await updateModuleStatusInApi(slug, row, nextStatus)) ?? nextStatus;
            }
            setRow((current) => {
              const updated = { ...current, status: nextStatus };
              updateStoredRow(slug, updated);
              sessionStorage.setItem(activeRecordKey(slug), rowKey(updated));
              return updated;
            });
            setConfirmStatus(false);
            setToast(`${pickRecordTitle(row)} status updated successfully`);
          } catch (error) {
            setConfirmStatus(false);
            setToast(apiMessage(error, "Status update failed. Please check server response."));
          }
        }}
      />
      <ImageModal image={imagePreview} onHide={() => setImagePreview("")} />
    </>
  );
};

const Field = ({ label, name, type = "text", as = "input", options, multiple = false, required = true, readOnly = false, accept, value = "", allowCustom = false, onValueChange, disabled = false, step }) => {
  const initialSelected = multiple
    ? String(value || "").split(",").map((item) => item.trim()).filter(Boolean).map(selectOption)
    : value ? selectOption(value) : null;
  const [selected, setSelected] = useState(initialSelected);
  const [textValue, setTextValue] = useState((type === "date" || type === "datetime-local") ? toDateInputValue(value) : value ?? "");
  const inputType = type;
  const hiddenValue = multiple ? selected.map((option) => option.value).join(", ") : selected?.value || "";

  useEffect(() => {
    const nextSelected = multiple
      ? String(value || "").split(",").map((item) => item.trim()).filter(Boolean).map(selectOption)
      : value ? selectOption(value) : null;
    setSelected(nextSelected);
  }, [multiple, value]);

  useEffect(() => {
    const nextTextValue = type === "date" || type === "datetime-local" ? toDateInputValue(value) : value ?? "";
    setTextValue(nextTextValue);
  }, [type, value]);

  return (
    <div className="form-group mb-3 row">
      <label className="col-lg-4 col-form-label" htmlFor={as === "select" && !allowCustom ? `${name}-select` : name}>
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <div className="col-lg-8">
        {allowCustom ? (
          <>
            <input
              className="form-control"
              list={`${name}-options`}
              id={name}
              name={name}
              placeholder={label}
              value={textValue}
              onChange={(event) => setTextValue(event.target.value)}
              required={required}
            />
            <datalist id={`${name}-options`}>
              {(options || []).map((option) => <option value={option} key={option} />)}
            </datalist>
          </>
        ) : as === "select" ? (
          <div className="card-body Cms-selecter p-0">
            <Select
              inputId={`${name}-select`}
              options={toSelectOptions(options)}
              className="custom-react-select"
              classNamePrefix="rti-react-select"
              isClearable
              isMulti={multiple}
              isDisabled={disabled}
              closeMenuOnSelect={!multiple}
              components={multiple ? { ClearIndicator } : undefined}
              styles={multiple ? { clearIndicator: ClearIndicatorStyles } : undefined}
              placeholder={label}
              value={selected}
              onChange={(value) => {
                setSelected(value || (multiple ? [] : null));
                if (!multiple) onValueChange?.(value?.value || "");
              }}
            />
            <input type="hidden" id={name} name={name} value={hiddenValue} readOnly />
          </div>
        ) : as === "textarea" ? (
          <textarea className="form-control" id={name} name={name} rows="5" placeholder={label} value={textValue} onChange={(event) => setTextValue(event.target.value)} />
        ) : (
          <input
            type={inputType}
            className="form-control"
            id={name}
            name={name}
            placeholder={label}
            readOnly={readOnly}
            accept={accept}
            value={type === "file" ? undefined : textValue}
            title={type === "tel" ? "Enter a 10 digit mobile number starting with 6, 7, 8 or 9. Repeated same digits are not allowed." : name === "map-link" ? "Enter a valid Google Maps link." : undefined}
            maxLength={type === "tel" ? 10 : undefined}
            min={undefined}
            step={step}
            required={required}
            disabled={disabled}
            pattern={name === "map-link" ? googleMapsPattern : type === "email" ? emailPattern : type === "tel" ? indianPhonePattern : undefined}
            onChange={(event) => {
              if (type !== "file") setTextValue(event.currentTarget.value);
            }}
            onInput={type === "tel" ? (event) => {
              event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 10);
              setTextValue(event.currentTarget.value);
            } : undefined}
          />
        )}
      </div>
    </div>
  );
};

const makeRecordFromForm = async (slug, config, form, existing = {}) => {
  const formData = new FormData(form);
  const data = {};
  for (const [key, value] of formData.entries()) {
    if (value instanceof File) {
      if (value.size) {
        data[key] = value.name;
        if (!["e-paper", "news", "advertisement", "ecom-sell"].includes(slug)) data[`${key}Url`] = await readFileAsDataUrl(value);
      }
      continue;
    }
    data[key] = value;
  }
  const now = formatDisplayDate(new Date());
  const generatedId = buildSequentialId(slug, getRows(slug));
  const questionNumbers = Array.from(form.querySelectorAll("[data-question-number]")).map((node) => node.dataset.questionNumber);
  const questions = questionNumbers.map((item) => ({
    id: data[`question-id-${item}`] || undefined,
    question: data[`question-${item}`] || "",
    marks: data[`marks-${item}`] || "",
    optionA: data[`option-a-${item}`] || "",
    optionB: data[`option-b-${item}`] || "",
    optionC: data[`option-c-${item}`] || "",
    optionD: data[`option-d-${item}`] || "",
    correctAnswer: data[`correct-${item}`] || "",
    explanation: data[`explanation-${item}`] || "",
  })).filter((question) => question.question.trim());
  const firstName = data.firstname || data["full-name"] || data.name || "";
  const lastName = data.lastname || "";
  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  const profileImage = data.imageUrl || existing.profile_image || existing.image || data.image || "";

  return {
    ...existing,
    _local: true,
    _rowKey: rowKey(existing) || generatedId,
    sr: existing.sr || Date.now(),
    id: slug === "user-profile" ? (data["user-id"] || existing.id || generatedId) : (data.id || data["news-id"] || data["epaper-id"] || data["ad-id"] || data["office-id"] || existing.id || generatedId),
    adId: data["ad-id"] || existing.adId || "",
    userId: slug === "user-profile" ? (data["user-id"] || existing.userId || generatedId) : (data["user-id"] || existing.userId || ""),
    profileId: slug === "user-profile" ? (data["user-id"] || existing.profileId || generatedId) : (data["user-id"] || existing.profileId || ""),
    transactionId: data["transaction-id"] || existing.transactionId || generatedId,
    orderId: data["order-id"] || "",
    firstname: firstName,
    lastname: lastName,
    name: fullName || firstName || "New Record",
    username: fullName || firstName || "New Record",
    author: data.author || "",
    email: data.email || "",
    phone: data.phone || data["mobile-number"] || "",
    mobileNumber: data["mobile-number"] || data.phone || "",
    password: data.password || "",
    profile_image: profileImage || "",
    image: profileImage || data["media-fileUrl"] || existing.image || (["user", "ad"].includes(config.form) ? profile : undefined),
    state: data.state || "",
    district: data.district || "",
    taluka: data.taluka || "",
    role: data.role || "",
    category: data.category || "",
    sub_id: data.sub_id || existing.sub_id || "",
    subject: data.subject || "",
    difficulty: data.difficulty || "",
    testType: data["test-types"] || "",
    product: data["product-name"] || "",
    productName: data["product-name"] || data.title || "",
    sellerName: data["seller-name"] || existing.sellerName || fullName || data.name || "",
    title: data.title || data["product-name"] || fullName || firstName || "New Record",
    officeName: data["office-name"] || "",
    location: data.location || data.city || "",
    contact: data.contact || data.phone || data["mobile-number"] || "",
    quantity: data.quantity || "",
    address: data.address || "",
    mapLink: data["map-link"] || existing.mapLink || "",
    userType: data["user-type"] || "",
    mediaFile: data["media-file"] || existing.mediaFile || "",
    mediaFileUrl: data["media-fileUrl"] || existing.mediaFileUrl || "",
    pdfFiles: data["pdf-files"] || existing.pdfFiles || "",
    pdfFilesUrl: data["pdf-filesUrl"] || existing.pdfFilesUrl || "",
    publishDate: formatDisplayDate(data["publish-date"]) || "",
    totalPage: data["total-page"] || "",
    amount: data.amount || data.price || "",
    price: data.price || "",
    credits: data.credits || existing.credits || "",
    total_credit: data.total_credit || data.total_credits || data.credits || existing.total_credit || "",
    total_credits: data.total_credits || data.total_credit || data.credits || existing.total_credits || "",
    creditsUsed: data["credits-used"] || existing.creditsUsed || "",
    creditsLeft: data["credits-left"] || existing.creditsLeft || "",
    days: data.days || existing.days || "",
    offerPrice: data["offer-price"] || data.offer_price || existing.offerPrice || existing.offer_price || "",
    offer_price: data["offer-price"] || data.offer_price || existing.offer_price || existing.offerPrice || "",
    message: data.message || "",
    sentBy: data["sent-by"] || existing.sentBy || "",
    description: data.description || data.bio || "",
    bio: data.bio || data.description || "",
    status: data.status || "Active",
    questions,
    question: questions[0]?.question || data.question || "",
    optionA: questions[0]?.optionA || data.optionA || "",
    optionB: questions[0]?.optionB || data.optionB || "",
    optionC: questions[0]?.optionC || data.optionC || "",
    optionD: questions[0]?.optionD || data.optionD || "",
    correctAnswer: questions[0]?.correctAnswer || data.correctAnswer || "",
    explanation: questions[0]?.explanation || data.explanation || "",
    marks: data.marks || questions.reduce((total, item) => total + Number(item.marks || 0), 0) || "",
    startDate: formatDisplayDate(data["start-date"]) || "",
    endDate: formatDisplayDate(data["end-date"]) || "",
    subscriptionStartDate: formatDisplayDate(data["start-date"]) || "",
    subscriptionEndDate: formatDisplayDate(data["end-date"]) || "",
    startDateTime: formatDisplayDate(data["start-date-time"]) || "",
    endDateTime: formatDisplayDate(data["end-date-time"]) || "",
    sentAt: formatDisplayDate(data["sent-at"]) || "",
    createdDate: existing.createdDate || now,
    createdAt: formatDisplayDate(data["created-at"]) || now,
    updatedAt: formatDisplayDate(data["updated-at"]) || now,
  };
};

const looksLikeBadGmail = (email = "") => {
  const domain = String(email).split("@")[1] || "";
  return /g\s*m\s*a\s*i\s*l/i.test(domain) && domain.toLowerCase() !== "gmail.com";
};

const validateModuleForm = (slug, form) => {
  const email = form.elements.email?.value || "";
  if (email && (!new RegExp(emailPattern).test(email) || looksLikeBadGmail(email))) {
    swal("Invalid Email", "Please enter a valid email address. Gmail addresses must end with @gmail.com.", "error");
    form.elements.email?.focus();
    return false;
  }

  const phoneInput = form.elements.phone || form.elements["mobile-number"];
  if (phoneInput?.value && !new RegExp(`^${indianPhonePattern}$`).test(phoneInput.value)) {
    swal("Invalid Phone Number", "Enter a unique 10 digit number starting with 6, 7, 8 or 9.", "error");
    phoneInput.focus();
    return false;
  }

  const mapLink = form.elements["map-link"]?.value || "";
  if (mapLink && !new RegExp(googleMapsPattern, "i").test(mapLink)) {
    swal("Invalid Map Link", "Please enter a valid Google Maps link.", "error");
    form.elements["map-link"]?.focus();
    return false;
  }

  const start = form.elements["start-date"]?.value || form.elements["start-date-time"]?.value || "";
  const end = form.elements["end-date"]?.value || form.elements["end-date-time"]?.value || "";
  if (start && end && new Date(end) <= new Date(start)) {
    swal("Invalid Date Range", "End date must be after start date.", "error");
    (form.elements["end-date"] || form.elements["end-date-time"])?.focus();
    return false;
  }

  return true;
};

const attachmentKind = (url, mediaType, field) => {
  const path = url.split(/[?#]/, 1)[0];
  if (field === "pdf-files") return "PDF";
  if (Number(mediaType) === 4) return "media";
  if (Number(mediaType) === 2 || /\.(mp4|mov|webm|avi|m4v)$/i.test(path)) return "video";
  if (Number(mediaType) === 3 || /\.pdf$/i.test(path)) return "PDF";
  if (Number(mediaType) === 1 || /\.(png|jpe?g|webp|gif|avif|svg|bmp)$/i.test(path) || /^data:image\//i.test(url)) return "image";
  return "media";
};

const AttachmentPreview = ({ url, kind }) => {
  const [failed, setFailed] = useState(false);
  return (
    <a href={url} target="_blank" rel="noreferrer" className="rti-form-attachment" aria-label={`Open ${kind} in a new tab`}>
      {kind === "image" && !failed ? (
        <img src={url} alt="Current attachment" onError={() => setFailed(true)} />
      ) : (
        <span className="rti-form-attachment-label">
          <i className={kind === "video" ? "fa-solid fa-play" : "fa-solid fa-paperclip"} aria-hidden="true" />
          Open {kind}
          <i className="fa-solid fa-arrow-up-right-from-square ms-auto" aria-hidden="true" />
        </span>
      )}
    </a>
  );
};

const FileUpload = ({ label, name, accept, required, currentName, currentUrl, currentImages, mediaType }) => {
  const imageUrls = Array.isArray(currentImages) ? currentImages.filter((url) => typeof url === "string" && url.trim()) : [];
  const urls = [...new Set(imageUrls.length ? imageUrls : [currentUrl])].filter((url) =>
    typeof url === "string" && /^(https?:\/\/|\/(?!\/)|data:(?:image\/|application\/pdf[;,])|blob:)/i.test(url)
  ).map(resolveUserImageUrl);
  return (
    <div className="rti-form-media">
      <Field label={urls.length ? `Replace ${label.toLowerCase()}` : label} name={name} type="file" accept={accept} required={required && !currentName && !urls.length} />
      {urls.length > 0 && (
        <div className="rti-form-media-current">
          <p>Current media</p>
          <div className={urls.length > 1 ? "rti-form-attachment-grid" : undefined}>
            {urls.map((url) => <AttachmentPreview key={url} url={url} kind={imageUrls.length ? "image" : attachmentKind(url, mediaType, name)} />)}
          </div>
        </div>
      )}
    </div>
  );
};

const formFields = {
  user: [
    ["First Name", "firstname"],
    ["Last Name", "lastname"],
    ["Email Address", "email", "email"],
    ["Password", "password", "password"],
    ["Mobile Number", "mobile-number", "tel"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  network: [
    ["Rank/User ID", "rank-user-id"],
    ["Rank Name / Username", "username"],
    ["Required Referrals", "required-referrals", "number"],
    ["Commission Percentage", "commission-percentage", "number"],
    ["Reward Amount", "reward-amount", "number"],
    ["Bonus", "bonus", "number"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  news: [
    ["Title", "title"],
    ["Status", "status", "select", ["Active", "Inactive"]],
    ["Media File", "media-file", "file"],
    ["Description", "description", "textarea"],
  ],
  subscription: [
    ["Title", "title"],
    ["Description", "description", "textarea"],
    ["Credits", "credits", "number"],
    ["Price", "price", "number"],
    ["Offer Price", "offer-price", "number"],
    ["Days", "days", "number"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  commerceSubscription: [
    ["Subscription Title", "title"],
    ["Description", "description", "textarea"],
    ["Credits", "credits", "number"],
    ["Days", "days", "number"],
    ["Price", "price", "number"],
    ["Offer Price", "offer-price", "number"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  ecomBuy: [
    ["Product ID", "product-id"],
    ["User ID", "user_id"],
    ["Product Title", "title"],
    ["Seller Name", "seller-name"],
    ["Seller Contact", "contact", "tel"],
    ["Location", "location"],
    ["Price", "price", "number"],
    ["Quantity", "quantity", "number"],
    ["Description", "description", "textarea"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  ecomSell: [
    ["Subscription ID", "ecom_sub_id", "number"],
    ["Category", "category"],
    ["Product Title", "product_name"],
    ["Seller Contact", "conatct", "tel"],
    ["City", "city"],
    ["Product Image", "media-file", "file"],
    ["Start Date", "start_date", "date"],
    ["End Date", "end_date", "date"],
    ["Price", "price", "number"],
    ["Quantity", "quantity", "number"],
    ["Description", "description", "textarea"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  epaper: [
    ["Title", "title"],
    ["PDF Files", "pdf-files", "file"],
    ["Publish Date", "publish-date", "date"],
  ],
  ad: [
    ["Subscription ID", "ads_sub_id", "number"],
    ["Status", "status", "select", ["Active", "Inactive"]],
    ["Title", "title"],
    ["Media File", "media-file", "file"],
    ["Redirection Type", "redirection", "select", ["1", "2", "3", "4", "5"]],
    ["Redirection URL", "redirection_url", "url"],
    ["Start Date", "start_date", "date"],
    ["End Date", "end_date", "date"],
    ["Description", "description", "textarea"],
  ],
  adsSubscription: [
    ["Subscription Title", "title"],
    ["Description", "description", "textarea"],
    ["Price", "price", "number"],
    ["Offer Price", "offer-price", "number"],
    ["Credits", "credits", "number"],
    ["Days", "days", "number"],
    ["Status", "status", "select", ["Active", "Inactive"]],
  ],
  office: [
    ["Office ID", "office-id"],
    ["Office Name", "office-name"],
    ["Address", "address", "textarea"],
    ["Phone", "phone", "tel"],
    ["Email", "email", "email"],
    ["Map Link (Optional)", "map-link", "url"],
  ],
  notification: [
    ["ID", "id"],
    ["Title", "title"],
    ["Message", "message", "textarea"],
    ["User Type", "user-type", "select", ["All Users", "Premium Users", "Inactive Users"]],
    ["Sent By", "sent-by"],
    ["Sent At", "sent-at", "datetime-local"],
    ["Created At", "created-at", "datetime-local"],
    ["Updated At", "updated-at", "datetime-local"],
  ],
};

const QuizQuestions = ({ currentRow = {} }) => {
  const existingQuestions = currentRow.questions?.length ? currentRow.questions : [];
  const [questions, setQuestions] = useState(existingQuestions.length ? existingQuestions.map((_, index) => index + 1) : [1]);
  const totalMarks = questions.length * 5;

  return (
    <>
      <div className="mb-3 d-flex align-items-center justify-content-between">
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setQuestions((items) => [...items, Math.max(...items, 0) + 1])}>
          <i className="fa fa-plus me-1" />
          Add Question
        </button>
        <strong>Total Marks: {totalMarks}</strong>
      </div>
      {questions.map((item) => (
        <div className="rti-question-editor" key={item} data-question-number={item}>
          <input type="hidden" name={`question-id-${item}`} value={existingQuestions[item - 1]?.id || ""} />
          <div className="d-flex align-items-center justify-content-between">
            <h5 className="rti-question-title"><span>Question</span><strong>{item}</strong></h5>
            <button type="button" className="btn btn-danger btn-xs" onClick={() => setQuestions((items) => items.filter((question) => question !== item))}>
              <i className="fa fa-trash" />
            </button>
          </div>
          <Field label="Question" name={`question-${item}`} as="textarea" value={existingQuestions[item - 1]?.question || ""} />
          <Field label="Marks" name={`marks-${item}`} type="number" value={existingQuestions[item - 1]?.marks || ""} />
          <div className="row">
            <div className="col-xl-6"><Field label="Option A" name={`option-a-${item}`} value={existingQuestions[item - 1]?.optionA || ""} /></div>
            <div className="col-xl-6"><Field label="Option B" name={`option-b-${item}`} value={existingQuestions[item - 1]?.optionB || ""} /></div>
            <div className="col-xl-6"><Field label="Option C" name={`option-c-${item}`} value={existingQuestions[item - 1]?.optionC || ""} /></div>
            <div className="col-xl-6"><Field label="Option D" name={`option-d-${item}`} value={existingQuestions[item - 1]?.optionD || ""} /></div>
          </div>
          <Field label="Correct Answer" name={`correct-${item}`} as="select" options={["A", "B", "C", "D"]} value={existingQuestions[item - 1]?.correctAnswer || ""} />
          <Field label="Explanation" name={`explanation-${item}`} as="textarea" value={existingQuestions[item - 1]?.explanation || ""} />
        </div>
      ))}
    </>
  );
};

export const ModuleForm = ({ slug, mode = "Update" }) => {
  const config = getConfig(slug);
  const navigate = useNavigate();
  const fields = formFields[config.form] || [];
  const isQuiz = config.form === "quiz";
  const [selectedRow] = useState(() => mode === "Update" ? activeRow(slug, true) : {});
  const [quizDetails, setQuizDetails] = useState(null);
  const [savedQuiz, setSavedQuiz] = useState(null);
  const currentRow = quizDetails || selectedRow;
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isQuiz || mode !== "Update" || !selectedRow.id) return;
    let active = true;
    showModuleFromApi("quiz", selectedRow)
      .then((record) => { if (active) setQuizDetails(record); })
      .catch((error) => { if (active) setToast(apiMessage(error, "Unable to load the quiz.")); });
    return () => { active = false; };
  }, [isQuiz, mode, selectedRow]);

  const allFields = useMemo(() => {
    if (!isQuiz) return fields;
    return [
      ["Title", "title"],
      ["Group Key", "group_key"],
      ["Subject", "subject", "select", ["RTI", "BNS", "Journalism"]],
      ["Difficulty", "difficulty", "select", ["Easy", "Medium", "Hard"]],
      ["Status", "status", "select", ["Active", "Inactive"]],
      ["Test Types", "test-types", "select", ["Practice (20 Q)", "Training (50 Q)", "Exam (100 Q)"]],
      ["Time (minutes)", "time_in_min", "number"],
    ];
  }, [fields, isQuiz]);

  const submitLabel =
    mode === "Add"
      ? slug === "news" ? "Create News"
        : slug === "subscription-plan" ? "Create Subscription"
          : ["ecommerce-subscription", "ads-subscription"].includes(slug) ? "Create Plan"
            : slug === "quiz" ? "Submit All Questions"
              : `Create ${config.title}`
      : slug === "subscription-plan" ? "Create Subscription" : `Update ${config.title}`;

  const fieldValue = (name) => {
    const map = {
      firstname: currentRow.firstname || currentRow.name || "",
      lastname: currentRow.lastname || "",
      "full-name": currentRow.name || currentRow.firstname || "",
      "mobile-number": currentRow.mobileNumber || currentRow.phone,
      "rank-user-id": currentRow.userId,
      "required-referrals": currentRow.requiredReferrals,
      "commission-percentage": currentRow.commissionPercentage || currentRow.commission,
      "reward-amount": currentRow.rewardAmount,
      "created-at": currentRow.createdAt,
      "epaper-id": currentRow.id,
      "publish-date": currentRow.publishDate,
      "total-page": currentRow.totalPage,
      "ad-id": currentRow.adId || currentRow.id,
      "product-name": currentRow.productName || currentRow.product,
      "credits-used": currentRow.creditsUsed,
      "credits-left": currentRow.creditsLeft,
      days: currentRow.days,
      "offer-price": currentRow.offerPrice,
      "start-date": currentRow.subscriptionStartDate || currentRow.startDate,
      "end-date": currentRow.subscriptionEndDate || currentRow.endDate,
      "start-date-time": currentRow.startDateTime,
      "end-date-time": currentRow.endDateTime,
      "media-file": currentRow.mediaFile,
      "pdf-files": currentRow.pdfFiles,
      "office-id": currentRow.id,
      "office-name": currentRow.officeName,
      "map-link": currentRow.mapLink,
      "user-type": currentRow.userType,
      "sent-by": currentRow.sentBy,
      "sent-at": currentRow.sentAt,
      "updated-at": currentRow.updatedAt,
      "test-types": currentRow.testType,
    };
    return map[name] ?? currentRow[name] ?? "";
  };

  const renderField = ([label, name, type, options]) => {
    if (type === "select") return <Field key={name} label={label} name={name} as="select" options={options} value={fieldValue(name)} />;
    if (type === "select-multiple") return <Field key={name} label={label} name={name} as="select" options={options} multiple value={fieldValue(name)} />;
    if (type === "textarea") return <Field key={name} label={label} name={name} as="textarea" value={fieldValue(name)} />;
    if (type === "file") {
      const accept = name === "pdf-files" ? ".pdf,application/pdf"
        : slug === "ecom-sell" ? "image/*"
          : slug === "news" ? "image/*,video/*,application/pdf" : "image/*,video/*";
      const currentUrl = name === "pdf-files" ? currentRow.pdfFilesUrl : currentRow.mediaFileUrl || currentRow.image;
      return (
        <FileUpload
          key={name}
          label={label}
          name={name}
          accept={accept}
          required={slug === "ecom-sell" ? mode === "Add" : slug === "e-paper"}
          currentName={fieldValue(name)}
          currentUrl={currentUrl}
          currentImages={name === "media-file" ? currentRow.images : undefined}
          mediaType={currentRow.media_type}
        />
      );
    }
    const optional = (slug === "advertisement" && ["redirection_url", "start_date", "end_date"].includes(name)) ||
      ((isAdPlanModule(slug) || isSubscriptionApiSlug(slug)) && name === "days");
    const required = name === "password" ? mode !== "Update" : !optional;
    const step = ["price", "offer-price"].includes(name) ? "any" : undefined;
    return <Field key={name} label={label} name={name} type={type || "text"} value={fieldValue(name)} required={required} step={step} />;
  };

  return (
    <>
      <AppToast show={Boolean(toast)} variant="error" message={toast} onClose={() => setToast("")} />
      <PageHeading title={mode === "Update" ? `Edit ${config.title}` : `Add ${config.title}`}>
        <Link to={`/admin/${slug}`} className="btn btn-light rti-form-back" aria-label={`Back to ${config.title}`}>
          <i className="fa fa-arrow-left" aria-hidden="true" />
        </Link>
      </PageHeading>
      <div className={`card rti-module-form-card${slug === "news" ? " rti-news-form-card" : ""}`}>
        {slug === "user-profile" && mode === "Update" && currentRow.id ? (
          <div className="rti-profile-form-summary">
            <UserAvatar src={currentRow.image} fallbackSrc={currentRow.imageFallback} name={currentRow.name} className="rti-profile-form-avatar" />
            <div>
              <h4>{currentRow.name}</h4>
              <div className="rti-profile-form-meta">
                <span>ID: {currentRow.profileId || currentRow.id}</span>
                {currentRow.createdDate && <span>Member since {currentRow.createdDate}</span>}
                {statusBadge(currentRow.status)}
              </div>
            </div>
          </div>
        ) : slug !== "news" && slug !== "user-profile" && (
          <div className="card-header">
            <h4 className="card-title mb-0">{config.title} Details</h4>
          </div>
        )}
        <div className="card-body">
          <form className="form-valide" onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            if (!validateModuleForm(slug, form)) return;
            setSaving(true);
            try {
              const localRecord = await makeRecordFromForm(slug, config, form, currentRow);
              const record = isQuiz
                ? await saveQuizToApi(localRecord, savedQuiz || (mode === "Update" ? currentRow : {}), form, (paper) => setSavedQuiz({ ...paper, questions: currentRow.questions }))
                : slug === "user-profile"
                ? await saveUserToApi(localRecord, mode, currentRow)
                : MODULE_API_SLUGS.includes(slug)
                  ? await saveModuleToApi(slug, localRecord, mode, currentRow, form)
                  : localRecord;
              const currentRows = getRows(slug);
              const currentKey = rowKey(currentRow);
              const nextRows = mode === "Add"
                ? [record, ...currentRows]
                : currentRows.some((item) => rowKey(item) === currentKey)
                  ? currentRows.map((item) => rowKey(item) === currentKey ? record : item)
                  : [record, ...currentRows];
              saveStoredRows(slug, nextRows);
              sessionStorage.setItem(activeRecordKey(slug), rowKey(record));
              setToast("");
              sessionStorage.setItem("moduleToast", `${pickRecordTitle(record)} ${mode === "Add" ? "added" : "updated"} successfully`);
              navigate(`/admin/${slug}`);
            } catch (error) {
              setToast(apiMessage(error, `${mode} failed. Please check server response.`));
            } finally {
              setSaving(false);
            }
          }}>
            {slug === "news" ? (
              <div className="rti-news-form-fields">
                <div>{allFields.filter(([, name]) => name === "title" || name === "description").map(renderField)}</div>
                <div className="rti-news-form-sidebar">
                  {allFields.filter(([, name]) => name === "status" || name === "media-file").map(renderField)}
                </div>
              </div>
            ) : (
              <div className="row rti-module-form-fields">
                {slug === "user-profile" && (
                  <h4 className="rti-profile-form-section"><i className="fa-solid fa-user" aria-hidden="true" /> Profile information</h4>
                )}
                <div className="col-md-6">
                  {allFields.slice(0, Math.ceil(allFields.length / 2)).map(renderField)}
                </div>
                <div className="col-md-6">
                  {allFields.slice(Math.ceil(allFields.length / 2)).map(renderField)}
                </div>
                {config.form === "user" && (
                  <div className="col-12"><Field label="Biography" name="bio" as="textarea" value={currentRow.bio || ""} /></div>
                )}
              </div>
            )}
            {isQuiz && (mode === "Add" || quizDetails) && <QuizQuestions currentRow={currentRow} />}
            <div className="rti-module-form-actions">
              <Link to={`/admin/${slug}`} className="btn btn-light">Cancel</Link>
              <button type="submit" className="btn btn-primary" disabled={saving || (mode === "Update" && (!currentRow.id || (isQuiz && !quizDetails)))}>
                {saving && <span className="spinner-border spinner-border-sm me-2" />}
                {submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

const ModalShell = ({ slug, children }) => {
  const navigate = useNavigate();
  return (
    <div className="modal-page">
      <section className="delete-modal card rti-glass-status-shell">
        <button type="button" className="modal-close" onClick={() => navigate(`/admin/${slug}`)}>
          <i className="fa-solid fa-xmark" />
        </button>
        {children}
      </section>
    </div>
  );
};

export const ModuleDelete = ({ slug }) => {
  const navigate = useNavigate();
  const row = activeRow(slug, true);
  const canRestore = isRestorableQuizRow(slug, row);
  const [toast, setToast] = useState("");
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <AppToast show={Boolean(toast)} variant="error" message={toast} onClose={() => setToast("")} />
      <ModalShell slug={slug}>
        <img src={row.image || profile} alt={row.name || row.title} />
        <h3>{canRestore ? "Restore Confirmation" : "Delete Confirmation"}</h3>
        <p>{row.name || row.username || row.title || row.officeName || row.id}</p>
        <p>{row.email || "admin@example.com"}</p>
        <p>{row.phone || "9876543210"}</p>
        <button
          type="button"
          className={`btn ${canRestore ? "btn-success" : "btn-danger"}`}
          disabled={deleting || !rowKey(row)}
          onClick={async () => {
            setDeleting(true);
            try {
              if (canRestore) {
                await restoreQuizFromApi(row);
              } else if (slug === "user-profile" || slug === "dashboard") {
                await deleteUserFromApi(row);
              } else if (MODULE_API_SLUGS.includes(slug)) {
                await deleteModuleFromApi(slug, row);
              }
              if (canRestore) {
                const remainingDeletedKeys = getDeletedKeys(slug).filter((key) => key !== rowKey(row));
                saveDeletedKeys(slug, remainingDeletedKeys);
                updateStoredRow(slug, { ...row, deleted_at: "", deletedAt: "", trashed: false, is_deleted: false, status: row.status || "Active" });
              } else {
                const deletedKey = rowKey(row);
                const nextRows = getRows(slug).filter((item) => rowKey(item) !== deletedKey);
                saveStoredRows(slug, nextRows);
                saveDeletedKeys(slug, Array.from(new Set([...getDeletedKeys(slug), deletedKey])));
              }
              sessionStorage.setItem("moduleToast", `${pickRecordTitle(row)} ${canRestore ? "restored" : "deleted"} successfully`);
              navigate(`/admin/${slug}`);
            } catch (error) {
              setToast(apiMessage(error, `${canRestore ? "Restore" : "Delete"} failed. Please check server response.`));
            } finally {
              setDeleting(false);
            }
          }}
        >
          {deleting && <span className="spinner-border spinner-border-sm me-2" />}
          {canRestore ? "Restore" : "Delete"}
        </button>
      </ModalShell>
    </>
  );
};

export const ModuleStatus = ({ slug }) => {
  const row = activeRow(slug);
  const [active, setActive] = useState((row.status || "Active") === "Active");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <AppToast show={Boolean(toast)} variant="error" message={toast} onClose={() => setToast("")} />
      <ModalShell slug={slug}>
        <img src={row.image || profile} alt={row.name || row.title} />
        <h3>Status Update</h3>
        <p>{row.name || row.username || row.title || row.productName}</p>
        <p>{row.email || "admin@example.com"}</p>
        <p>{row.phone || "9876543210"}</p>
        <p>Current status: {statusBadge(active ? "Active" : "Inactive")}</p>
        <div className="form-check form-switch d-inline-flex align-items-center gap-2 justify-content-center">
          <input
            className="form-check-input"
            type="checkbox"
            role="switch"
            checked={active}
            disabled={saving}
            onChange={() => setActive((value) => !value)}
            id="statusSwitch"
          />
          <label className="form-check-label" htmlFor="statusSwitch">
            {active ? "Active" : "Inactive"}
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primary mt-2"
          disabled={saving}
          onClick={async () => {
            let nextStatus = active ? "Active" : "Inactive";
            setSaving(true);
            try {
              if (slug === "user-profile" || slug === "dashboard") {
                await updateUserStatusInApi(row, nextStatus);
              } else if (MODULE_API_SLUGS.includes(slug)) {
                nextStatus = (await updateModuleStatusInApi(slug, row, nextStatus)) ?? nextStatus;
              }
              updateStoredRow(slug, { ...row, status: nextStatus });
              sessionStorage.setItem("moduleToast", `${pickRecordTitle(row)} status updated successfully`);
              navigate(`/admin/${slug}`);
            } catch (error) {
              setToast(apiMessage(error, "Status update failed. Please check server response."));
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving && <span className="spinner-border spinner-border-sm me-2" />}
          Done
        </button>
      </ModalShell>
    </>
  );
};

export const ModuleDeleted = ModuleDelete;
