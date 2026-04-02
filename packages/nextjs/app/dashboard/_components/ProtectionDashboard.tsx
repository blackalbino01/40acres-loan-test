"use client";

import { useEffect, useMemo, useState } from "react";
import { formatEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

const HEALTH_FACTOR_THRESHOLD = 10n ** 18n;

const formatCountdown = (seconds: bigint): string => {
  if (seconds <= 0n) return "0 mins remaining";
  const totalMinutes = Number(seconds / 60n);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} mins remaining`;
  return `${hours} hours ${minutes} mins remaining`;
};

const ProtectionDashboard = () => {
  const { address } = useAccount();
  const [now, setNow] = useState(Date.now());
  const [graceSnapshot, setGraceSnapshot] = useState<{ remaining: bigint; atMs: number }>({
    remaining: 0n,
    atMs: Date.now(),
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data: healthData } = useScaffoldReadContract({
    contractName: "Lending",
    functionName: "getHealthFactor",
    args: [address],
    watch: true,
  });

  useEffect(() => {
    if (!healthData) return;
    setGraceSnapshot({
      remaining: healthData[1],
      atMs: Date.now(),
    });
  }, [healthData]);

  const status = useMemo(() => {
    if (!address) {
      return {
        badge: "No wallet",
        message: "Connect a wallet to view your protection status.",
        tone: "bg-base-200 text-base-content",
        countdown: "",
        healthFactorText: "-",
      };
    }

    if (!healthData) {
      return {
        badge: "Loading",
        message: "Fetching your current lending protection status...",
        tone: "bg-base-200 text-base-content",
        countdown: "",
        healthFactorText: "-",
      };
    }

    const [healthFactorRaw] = healthData;
    const isSecure = healthFactorRaw >= HEALTH_FACTOR_THRESHOLD;
    const elapsedSeconds = BigInt(Math.floor((now - graceSnapshot.atMs) / 1000));
    let graceRemaining = 0n;
    if (graceSnapshot.remaining > elapsedSeconds) {
      graceRemaining = graceSnapshot.remaining - elapsedSeconds;
    }

    if (isSecure) {
      return {
        badge: "Equity Secure",
        message: "Your collateral is above the risk threshold.",
        tone: "bg-success/15 text-success",
        countdown: "",
        healthFactorText: Number(formatEther(healthFactorRaw)).toFixed(3),
      };
    }

    if (graceRemaining > 0n) {
      return {
        badge: "Safety Net Active",
        message: "Liquidation is blocked while your grace period is active.",
        tone: "bg-warning/20 text-warning",
        countdown: formatCountdown(graceRemaining),
        healthFactorText: Number(formatEther(healthFactorRaw)).toFixed(3),
      };
    }

    return {
      badge: "Protection Expired",
      message: "Your grace period has ended. Position can be liquidated.",
      tone: "bg-error/20 text-error",
      countdown: "0 mins remaining",
      healthFactorText: Number(formatEther(healthFactorRaw)).toFixed(3),
    };
  }, [address, healthData, now, graceSnapshot]);

  return (
    <div className="card bg-base-100 w-96 shadow-xl">
      <div className="card-body">
        <h2 className="card-title">Protection Dashboard</h2>
        <div className={`rounded-xl px-3 py-2 text-sm font-semibold w-fit ${status.tone}`}>{status.badge}</div>
        <p className="text-sm opacity-80">{status.message}</p>
        <div className="text-sm">
          <span className="font-semibold">Health Factor:</span> {status.healthFactorText}
        </div>
        {status.countdown ? (
          <div className="text-sm">
            <span className="font-semibold">Timer:</span> {status.countdown}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ProtectionDashboard;
