export const channel = 'tgzpmemez';
export const coverId = '9227';

const photo = (id, path) => ({
  id, type: 'photo', image: path ? 'https://cdn4.telesco.pe/file/' + path + '.jpg' : undefined
});
const video = (id) => ({id, type: 'video'});

export const initialPosts = [
  photo('9230', 'MtZquryG1B-0n36qCMTiqpvMLwEq2zPnPxGUtofHFvSsGCxKfj7wnHHyv6H9HjUGvqeLLCMNxxhQQSQ9AGovYe0Ph8weoBJYlGnsSm0PpVWK7X32zxg9mdCcR3viYAjz9zJRxfj8JaVgCDcVL6rFK64q67dmiJrCAMOEUzYdSM5s8phmsTwsofIAjbeU1YXsoD9NxsSRJTTKsR0qO1eIsw0DUbHq-YokcbsFZ00AdDQBKERyazA1WNEj6hNHei7sSzcFqYLtQPOD1W2AOpzeFy9cuibGNISoJCbwFqqrvLCBELBOgG6wNeTp_WYE0POxZ3_U9u5SzFiWS1_JURjmeg'),
  photo('9228', 'L1GD8XHKhTooHySeMgtURlPA2aYiSNDVXfpuClf0UPtPdUvlwox06xY-nId4JYIhiNFUgCGixSMh4X_UXLcuCRzimbx2CpApoVkTBpK7IlSMIe-_dZR6hzc-WY2GoHjgfls-TDn7RoKfV4On31fi_C2zxG7nR35IN6N1CgNXFSYYvhwEiXt72YftRa9eEGWeKbA9z1FM9zf3BRI7JgBp-RQ5GvLjzvAIDXUQRtjelY-DAH7xTMqxMcMSOlakZ32e79ATCCmluJ7YNeblYmEpiuikZcM2TzhJz99AVysLfoRnghNc2Wm3CtI7Tf0EZcc95OFS0HLYZ3S_EGa8u3zQnA'),
  photo('9227', 'cCPiQQ8YH6kAS3oNFovwSJEZ41iaNfZJdkM-TLp-dla-sWNSvsbao52dHnXtDYFlKUkPMwHpSV_YMQwRQwYquhMWlIdn3sU6PepuVvTMjfNZkZA2Wz5fkUgxvdx_N35lE7ZAzsOoRcTl3VOoBUT3lvbXbQ15nP3H-FuoaZC_QSXge5yUh-9_poGasoY8orp3AIwp7JDppc6_43JBjspM7SQ0aU2K6kHvwWWKZmF9zKb26AqXWRRipFzNTQd-Qq5xD0GNg8aETN9OHl0iimg2F68dO2oBSoMg9iT-wkNXwCyxLafz8C4jRXqz_o-6XAkk6ahLSeOnUXiZTcocMZzTcQ'),
  video('9229'),
  photo('9226', 'JLBr8OEoIsnd4H3aPaDxE1Tc5o2m7w1_iovVUYReLH-5sfbcM6RFu6Q8EeXf0QZJ4_uwwDq5uEZdN0uD8t2wQrM5ZnhIm_E_g8ffAP5tGxJNcqe3mz4hfCxJ712xkJAby47t-E0HjqytdwvUweKAkcxxJrJzIFeebxDddJkDsMjhcvJguk_qrVQGMkqMnr99JvfmxfveixJPCaoFI1zDjhMdFdpmxOb87c4_8ISILkm8wj0HprDd4KuYtN3D8do1w1LIbgZI87V1JJ34oaYDku75yTmxLd_coqbjIkIENvX7DT1GA_CgrINkJWVKUJ-KcCckPpd5CC5vy54QARVI8g'),
  video('9225'), video('9224'),
  photo('9223', 'GjBOpAzYBvIlHpr3r4DbE15dqZ7qDgSZLhQd-RCXs5a_nkz_ckedzHr5J-Rz9-tV83oLxvk6P0UgMW_wUOaoYQLsPYUO-Huk8Vx1Q5W9w0WQZ9WEUxsYB1ze7Jmu0pkroIjuzLzwbd6vD8Hhaz2wHpl4DuFrGJ7yHmvseDvozEpcsPszF37OefH35YqrS6_iPx5DcRBSHi54keLW7rV53rXcDGW3zwnCZiGAKqcFA9nqpoHBcHdR7xrKcZQZft1MyMcadRcPRz_lqNyFZAvIbIEITEGlLmGfBlnLCiQOCJmnAUAeM32_awn8UrfQzOyhXEW5dP39vDeazl9PNSt77g'),
  photo('9222'), photo('9221'), video('9220'), photo('9219'),
  photo('9218'), photo('9217'), video('9216'), photo('9215'), video('9214'),
  video('9213'), photo('9212'), photo('9211')
];
