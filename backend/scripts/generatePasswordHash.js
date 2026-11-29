
const bcrypt = require("bcryptjs");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question("Enter a password to hash: ", async (password) => {
  if (!password || password.length < 8) {
    console.log("Password must contain at least 8 characters.");
    rl.close();
    return;
  }

  try {
    const hash = await bcrypt.hash(password, 12);
    console.log("\nBcrypt Hash:\n", hash);
  } catch (error) {
    console.error("Hash generation failed:", error.message);
  }

  rl.close();
});
