"use client";

import * as React from "react";
import {
  MapPin,
  Check,
  Plus,
  Trash2,
  Star,
  Building2,
  Home,
  User,
  History,
  BookmarkCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useSavedAddressStore } from "@/stores/saved-address-store";
import type { SavedAddress } from "@givvly/contracts";

export type SavedAddressSelectorProps = {
  selectedAddressId?: string | null;
  onSelectAddress: (address: SavedAddress) => void;
  onClearSelection?: () => void;
  pastOrders?: Array<{
    recipientName?: string;
    recipientPhone?: string;
    buyerEmail?: string;
    address?: any;
  }>;
};

export function SavedAddressSelector({
  selectedAddressId,
  onSelectAddress,
  onClearSelection,
  pastOrders = [],
}: SavedAddressSelectorProps) {
  const {
    addresses,
    deleteAddress,
    setDefaultAddress,
    importFromPastOrders,
  } = useSavedAddressStore();

  const [isImporting, setIsImporting] = React.useState(false);
  const manualClearedRef = React.useRef(false);

  // Auto-import past orders on first load if store is completely empty
  React.useEffect(() => {
    if (addresses.length === 0 && pastOrders.length > 0 && !isImporting) {
      setIsImporting(true);
      importFromPastOrders(pastOrders);
    }
  }, [addresses.length, pastOrders, importFromPastOrders, isImporting]);

  // Auto-select the primary (default) or first saved address on initial load
  React.useEffect(() => {
    if (manualClearedRef.current) return;
    if (selectedAddressId) return;
    if (addresses.length === 0) return;

    const primary = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (primary) {
      onSelectAddress(primary);
    }
  }, [addresses, selectedAddressId, onSelectAddress]);

  if (addresses.length === 0 && pastOrders.length === 0) {
    return null;
  }

  const getLabelIcon = (label?: string) => {
    const l = (label || "").toLowerCase();
    if (l.includes("home") || l.includes("house") || l.includes("residence")) {
      return <Home className="h-3.5 w-3.5 text-primary" />;
    }
    if (l.includes("work") || l.includes("office") || l.includes("biz")) {
      return <Building2 className="h-3.5 w-3.5 text-primary" />;
    }
    return <MapPin className="h-3.5 w-3.5 text-primary" />;
  };

  return (
    <div className="space-y-3.5 rounded-2xl border border-border/80 bg-card/70 p-4 sm:p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-foreground">
                Presaved Delivery Addresses
              </h3>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-medium">
                {addresses.length} saved
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tap a saved destination to auto-fill recipient &amp; delivery details.
            </p>
          </div>
        </div>
        {selectedAddressId && onClearSelection && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              manualClearedRef.current = true;
              onClearSelection();
            }}
            className="h-8 rounded-full px-3 text-xs font-medium"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Use a new address
          </Button>
        )}
      </div>

      {/* Address Cards Grid (single column if 1 address, 2 columns for multiple) */}
      <div
        className={`grid grid-cols-1 gap-3 pt-1 ${
          addresses.length > 1 ? "sm:grid-cols-2" : ""
        }`}
      >
        {addresses.map((item) => {
          const isSelected = selectedAddressId === item.id;
          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                manualClearedRef.current = false;
                onSelectAddress(item);
                toast.success(`Selected address: ${item.label || item.recipientName}`);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  manualClearedRef.current = false;
                  onSelectAddress(item);
                  toast.success(`Selected address: ${item.label || item.recipientName}`);
                }
              }}
              className={`group relative flex flex-col justify-between rounded-xl p-3.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                isSelected
                  ? "border-2 border-primary bg-primary/[0.04] shadow-xs"
                  : "border border-border/80 bg-background hover:border-primary/45 hover:bg-muted/20"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      {getLabelIcon(item.label)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-heading font-semibold text-xs sm:text-sm text-foreground truncate">
                        {item.label || item.recipientName || "Delivery Address"}
                      </span>
                      {item.isDefault && (
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          Primary
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      title={item.isDefault ? "Primary address" : "Set as primary address"}
                      aria-label={item.isDefault ? "Default address" : "Set as default address"}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDefaultAddress(item.id);
                        toast.success(`Set "${item.label || item.recipientName}" as primary address`);
                      }}
                      className={`p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors ${
                        item.isDefault ? "text-amber-500" : "hover:text-amber-500"
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${item.isDefault ? "fill-amber-500" : ""}`} />
                    </button>
                    <button
                      type="button"
                      title="Remove saved address"
                      aria-label="Delete this saved address"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteAddress(item.id);
                        toast.info("Address removed from saved list");
                      }}
                      className="p-1.5 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-0.5 text-xs pl-8">
                  <p className="font-medium text-foreground truncate">
                    {item.recipientName}{" "}
                    <span className="font-mono text-muted-foreground font-normal">
                      • {item.recipientPhone}
                    </span>
                  </p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                    {item.street}, {item.area}, {item.city}, {item.state}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between pl-8">
                <span
                  className={`text-[11px] font-medium ${
                    isSelected ? "text-primary font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {isSelected ? "Delivering to this address" : "Tap to use this address"}
                </span>
                <div
                  className={`h-5 w-5 rounded-full flex items-center justify-center transition-colors ${
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "border border-muted-foreground/30 group-hover:border-primary"
                  }`}
                >
                  {isSelected && <Check className="h-3 w-3" />}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type SaveAddressToggleProps = {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
  onLabelChange: (label: string) => void;
  onSaveNow?: () => void;
  canSaveNow?: boolean;
};

export function SaveAddressToggle({
  enabled,
  onToggle,
  label,
  onLabelChange,
  onSaveNow,
  canSaveNow = false,
}: SaveAddressToggleProps) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/30 p-3 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookmarkCheck className="h-4 w-4 text-primary shrink-0" />
          <div>
            <Label
              htmlFor="saveAddressSwitch"
              className="text-xs font-semibold text-foreground cursor-pointer"
            >
              Save this delivery address &amp; contact for next time
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Reuse in 1-tap across future gifts and celebration checkouts
            </p>
          </div>
        </div>
        <Switch
          id="saveAddressSwitch"
          checked={enabled}
          onCheckedChange={onToggle}
        />
      </div>

      {enabled && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <div className="relative flex-1">
            <Input
              id="addressLabelInput"
              placeholder="Give this address a label (e.g. Home, Office, Mom's House)"
              value={label}
              onChange={(e) => onLabelChange(e.target.value)}
              className="h-9 text-xs bg-background"
            />
          </div>
          {onSaveNow && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canSaveNow}
              onClick={onSaveNow}
              className="h-9 shrink-0 text-xs font-medium"
            >
              Save to Address Book
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
