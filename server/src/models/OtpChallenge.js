import mongoose from 'mongoose';

const otpChallengeSchema = new mongoose.Schema(
  {
    challengeIdHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      required: true,
    },
    used: {
      type: Boolean,
      default: false,
      required: true,
    },
    lastSentAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    versionKey: false,
  }
);

export const OtpChallenge = mongoose.model('OtpChallenge', otpChallengeSchema);
