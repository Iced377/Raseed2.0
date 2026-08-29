"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, Calendar, DollarSign, Tag, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface TaxEvent {
    id?: string;
    event_type: string;
    event_date?: string;
    event_age?: number;
    amount: number;
    classification?: string;
    notes?: string;
    asset_id?: string;
    asset_name?: string;
}

interface TaxEventsProps {
    events: TaxEvent[];
    assets: any[];
    userId: string;
    currentAge: number;
}

const EVENT_TYPES = [
    { value: 'sale', label: 'Asset Sale', icon: '💰' },
    { value: 'partial_disposal', label: 'Partial Disposal', icon: '📉' },
    { value: 'lump_sum_withdrawal', label: 'Lump Sum Withdrawal', icon: '🏦' },
    { value: 'crystallisation', label: 'Pension Crystallisation', icon: '💎' },
    { value: 'gift', label: 'Gift / Transfer', icon: '🎁' },
    { value: 'transfer', label: 'Asset Transfer', icon: '↔️' },
];

const CLASSIFICATIONS = [
    { value: 'capital_gain', label: 'Capital Gain' },
    { value: 'pension_withdrawal', label: 'Pension Withdrawal' },
    { value: 'gift', label: 'Gift' },
    { value: 'inheritance', label: 'Inheritance' },
    { value: 'other', label: 'Other' },
];

export function TaxEvents({ events: initialEvents, assets, userId, currentAge }: TaxEventsProps) {
    const router = useRouter();
    const supabase = createClient();

    const [events, setEvents] = useState<TaxEvent[]>(initialEvents);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [newEvent, setNewEvent] = useState<TaxEvent>({
        event_type: 'sale',
        amount: 0,
        classification: 'capital_gain',
        notes: ''
    });

    const handleAddEvent = async () => {
        if (!newEvent.event_type || !newEvent.amount) return;

        setSaving(true);

        const eventData = {
            user_id: userId,
            asset_id: newEvent.asset_id || null,
            event_type: newEvent.event_type,
            event_date: newEvent.event_date || null,
            event_age: newEvent.event_age || null,
            amount: newEvent.amount,
            classification: newEvent.classification,
            notes: newEvent.notes
        };

        const { data, error } = await supabase
            .from('tax_events')
            .insert(eventData)
            .select()
            .single();

        if (!error && data) {
            setEvents([...events, data as any]);
            setNewEvent({
                event_type: 'sale',
                amount: 0,
                classification: 'capital_gain',
                notes: ''
            });
            setIsDialogOpen(false);
            router.refresh();
        }

        setSaving(false);
    };

    const handleDeleteEvent = async (eventId: string) => {
        const { error } = await supabase
            .from('tax_events')
            .delete()
            .eq('id', eventId);

        if (!error) {
            setEvents(events.filter(e => e.id !== eventId));
            router.refresh();
        }
    };

    const formatCurrency = (val: number) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    const getEventIcon = (type: string) =>
        EVENT_TYPES.find(t => t.value === type)?.icon || '📋';

    const getEventLabel = (type: string) =>
        EVENT_TYPES.find(t => t.value === type)?.label || type;

    return (
        <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-sm text-zinc-400 flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Tax Events
                </CardTitle>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm" variant="outline" className="h-8 text-xs">
                            <Plus className="h-3 w-3 mr-1" /> Add Event
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-zinc-900 border-zinc-800">
                        <DialogHeader>
                            <DialogTitle className="text-white">Add Tax Event</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 pt-4">
                            {/* Event Type */}
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Event Type</Label>
                                <Select
                                    value={newEvent.event_type}
                                    onValueChange={(v) => setNewEvent({ ...newEvent, event_type: v })}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-700">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {EVENT_TYPES.map(type => (
                                            <SelectItem key={type.value} value={type.value}>
                                                {type.icon} {type.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Asset (Optional) */}
                            {assets.length > 0 && (
                                <div className="space-y-2">
                                    <Label className="text-zinc-400">Related Asset (Optional)</Label>
                                    <Select
                                        value={newEvent.asset_id || "none"}
                                        onValueChange={(v) => setNewEvent({ ...newEvent, asset_id: v === "none" ? undefined : v })}
                                    >
                                        <SelectTrigger className="bg-zinc-950 border-zinc-700">
                                            <SelectValue placeholder="Select asset..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No specific asset</SelectItem>
                                            {assets.map(asset => (
                                                <SelectItem key={asset.id} value={asset.id}>
                                                    {asset.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {/* Amount */}
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Amount ($)</Label>
                                <div className="flex items-center">
                                    <DollarSign className="h-4 w-4 text-zinc-500 mr-2" />
                                    <Input
                                        type="number"
                                        value={newEvent.amount || ""}
                                        onChange={(e) => setNewEvent({ ...newEvent, amount: parseFloat(e.target.value) || 0 })}
                                        placeholder="0"
                                        className="bg-zinc-950 border-zinc-700"
                                    />
                                </div>
                            </div>

                            {/* Date or Age */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-zinc-400">Event Date</Label>
                                    <Input
                                        type="date"
                                        value={newEvent.event_date || ""}
                                        onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                                        className="bg-zinc-950 border-zinc-700 text-zinc-300"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-zinc-400">Or Age</Label>
                                    <Input
                                        type="number"
                                        value={newEvent.event_age || ""}
                                        onChange={(e) => setNewEvent({ ...newEvent, event_age: parseInt(e.target.value) || undefined })}
                                        placeholder={`e.g., ${currentAge + 5}`}
                                        className="bg-zinc-950 border-zinc-700"
                                    />
                                </div>
                            </div>

                            {/* Classification */}
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Tax Classification</Label>
                                <Select
                                    value={newEvent.classification || "capital_gain"}
                                    onValueChange={(v) => setNewEvent({ ...newEvent, classification: v })}
                                >
                                    <SelectTrigger className="bg-zinc-950 border-zinc-700">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {CLASSIFICATIONS.map(c => (
                                            <SelectItem key={c.value} value={c.value}>
                                                {c.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Notes */}
                            <div className="space-y-2">
                                <Label className="text-zinc-400">Notes (Optional)</Label>
                                <Input
                                    value={newEvent.notes || ""}
                                    onChange={(e) => setNewEvent({ ...newEvent, notes: e.target.value })}
                                    placeholder="e.g., Selling investment property"
                                    className="bg-zinc-950 border-zinc-700"
                                />
                            </div>

                            {/* Save Button */}
                            <Button
                                onClick={handleAddEvent}
                                disabled={saving || !newEvent.amount}
                                className="w-full"
                            >
                                {saving ? 'Saving...' : 'Add Event'}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                {events.length === 0 ? (
                    <div className="text-center py-6">
                        <Calendar className="h-8 w-8 text-zinc-700 mx-auto mb-2" />
                        <div className="text-zinc-500 text-sm">No tax events planned</div>
                        <div className="text-zinc-600 text-xs mt-1">Add sales, withdrawals, or gifts</div>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {events.map(event => (
                            <div
                                key={event.id}
                                className="flex items-center justify-between p-3 bg-zinc-950/50 rounded-lg group"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="text-xl">{getEventIcon(event.event_type)}</span>
                                    <div>
                                        <div className="text-zinc-300 text-sm font-medium">
                                            {getEventLabel(event.event_type)}
                                        </div>
                                        <div className="text-zinc-500 text-xs flex items-center gap-2">
                                            {event.event_date && (
                                                <span>{new Date(event.event_date).toLocaleDateString()}</span>
                                            )}
                                            {event.event_age && (
                                                <span>Age {event.event_age}</span>
                                            )}
                                            {event.notes && (
                                                <span className="text-zinc-600">• {event.notes}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-amber-400 font-mono font-medium">
                                        {formatCurrency(event.amount)}
                                    </span>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => event.id && handleDeleteEvent(event.id)}
                                        className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-300 hover:bg-red-900/20"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
