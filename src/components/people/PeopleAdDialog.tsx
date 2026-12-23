"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PEOPLE_AD_AVAILABLE } from "@/services/people.services";

export default function PeopleAdDialog({ onClose }: { onClose: () => void }) {
  const [nip, setNip] = useState("");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add from User AD</DialogTitle>
          <DialogDescription>
            Inquiry Active Directory belum tersedia. Gunakan Add Manually untuk
            menambahkan People.
          </DialogDescription>
        </DialogHeader>
        <label htmlFor="people-ad-nip">NIP</label>
        <Input
          id="people-ad-nip"
          value={nip}
          maxLength={100}
          onChange={(event) => setNip(event.target.value)}
        />
        <Button
          disabled={!PEOPLE_AD_AVAILABLE}
          className="bg-blue-600 hover:bg-blue-700"
          title="Inquiry AD belum tersedia"
        >
          Search AD
        </Button>
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
