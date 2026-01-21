const sendSMSOTP = async (mobile, otp) => {
  const formattedMobile = mobile.startsWith("+") ? mobile : `+91${mobile}`;

  const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: {
      authorization: process.env.FAST2SMS_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      route: "otp",
      numbers: formattedMobile,
      variables_values: otp,
    }),
  });

  const data = await response.json();
  console.log("📨 Fast2SMS RESPONSE:", data);
  return data;
};

export default sendSMSOTP;
