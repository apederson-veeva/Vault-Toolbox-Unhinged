/**
 * useDidtAudit.ts
 *
 * Custom hook for the DIDT? (Did I Do That?) feature.
 * Queries all 3 Vault audit trails (System, Document, Object) filtered
 * by the logged-in user and date range, with pagination support.
 * Also handles Gemini-powered summary generation.
 */

import { useState, useCallback } from 'react';
import {
    retrieveSystemAuditTrail,
    retrieveDocumentAuditTrail,
    retrieveObjectAuditTrail,
    retrieveAuditByPage,
} from '../../services/ApiService';
import { getVaultUsername } from '../../services/SharedServices';
import { AuditRecord, generateAuditSummary } from '../../services/GeminiService';

interface AuditQueryResult {
    auditRecords: AuditRecord[];
    isLoading: boolean;
    error: string;
    summary: string;
    isSummarizing: boolean;
    summaryError: string;
    fetchAuditLog: (startDate: string, endDate: string) => Promise<void>;
    generateSummary: () => Promise<void>;
    clearResults: () => void;
}

/**
 * Fetches all pages of an Audit API result and returns the combined data array.
 */
async function fetchAuditPages(initialRequest: () => Promise<any>): Promise<any[]> {
    const response = await initialRequest();

    if (response?.responseStatus !== 'SUCCESS') {
        const errorMsg = response?.errors?.[0]?.message || 'Audit retrieval failed';
        throw new Error(errorMsg);
    }

    let allData: any[] = response?.data || [];
    let nextPageUrl = response?.responseDetails?.next_page;

    while (nextPageUrl) {
        const pageResponse = await retrieveAuditByPage(nextPageUrl);
        if (pageResponse?.responseStatus !== 'SUCCESS') {
            break;
        }
        allData = allData.concat(pageResponse?.data || []);
        nextPageUrl = pageResponse?.responseDetails?.next_page;
    }

    return allData;
}

function mapToAuditRecord(row: any, source: 'System' | 'Document' | 'Object'): AuditRecord {
    return {
        id: (row.id || row.id__sys)?.toString() || '',
        timestamp: row.timestamp || row.timestamp__sys || '',
        user_name: row.user_name || row.user_name__sys || '',
        action: row.action || row.action__sys || '',
        item: row.item || row.item__sys || '',
        field_name: row.field_name || row.field_name__sys || '',
        old_value: row.old_value || row.old_value__sys || '',
        new_value: row.new_value || row.new_value__sys || '',
        action_type: row.action_type || row.action_type__sys || '',
        audit_source: source,
    };
}

export default function useDidtAudit(): AuditQueryResult {
    const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [summary, setSummary] = useState('');
    const [isSummarizing, setIsSummarizing] = useState(false);
    const [summaryError, setSummaryError] = useState('');

    const fetchAuditLog = useCallback(async (startDate: string, endDate: string) => {
        setIsLoading(true);
        setError('');
        setAuditRecords([]);
        setSummary('');
        setSummaryError('');

        const username = getVaultUsername();
        if (!username) {
            setError('Could not determine logged-in username. Please re-login.');
            setIsLoading(false);
            return;
        }

        // Audit API expects dates in ISO 8601 format (YYYY-MM-DDTHH:MM:SSZ)
        const start_date = `${startDate}T00:00:00Z`;
        const end_date = `${endDate}T23:59:59Z`;

        const auditSources: {
            fn: (p: any) => Promise<any>;
            source: 'System' | 'Document' | 'Object';
        }[] = [
            { fn: retrieveSystemAuditTrail, source: 'System' },
            { fn: retrieveDocumentAuditTrail, source: 'Document' },
            { fn: retrieveObjectAuditTrail, source: 'Object' },
        ];

        try {
            const results = await Promise.allSettled(
                auditSources.map(async ({ fn, source }) => {
                    const data = await fetchAuditPages(() =>
                        fn({
                            startDate: start_date,
                            endDate: end_date,
                            usernames: username,
                        }),
                    );
                    return data.map((row: any) => mapToAuditRecord(row, source));
                }),
            );

            let combined: AuditRecord[] = [];
            const errors: string[] = [];

            results.forEach((result, index) => {
                if (result.status === 'fulfilled') {
                    combined = combined.concat(result.value);
                } else {
                    errors.push(`${auditSources[index].source}: ${result.reason?.message || 'Unknown error'}`);
                }
            });

            // Sort combined results by timestamp descending
            combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

            setAuditRecords(combined);

            if (errors.length > 0 && combined.length === 0) {
                setError(`Failed to retrieve audit data:\n${errors.join('\n')}`);
            } else if (errors.length > 0) {
                // Partial success — show warning but still display results
                setError(`Some audit trails could not be retrieved: ${errors.join('; ')}`);
            } else if (combined.length === 0) {
                setError('No audit records found for the selected date range.');
            }
        } catch (e: any) {
            setError(e?.message || 'An unexpected error occurred while fetching audit data.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const generateSummary = useCallback(async () => {
        if (auditRecords.length === 0) return;

        setIsSummarizing(true);
        setSummaryError('');
        setSummary('');

        try {
            // Limit to 500 records to avoid token limits
            const recordsToSummarize = auditRecords.slice(0, 500);
            const result = await generateAuditSummary(recordsToSummarize);
            setSummary(result);
        } catch (e: any) {
            setSummaryError(e?.message || 'Failed to generate summary.');
        } finally {
            setIsSummarizing(false);
        }
    }, [auditRecords]);

    const clearResults = useCallback(() => {
        setAuditRecords([]);
        setError('');
        setSummary('');
        setSummaryError('');
    }, []);

    return {
        auditRecords,
        isLoading,
        error,
        summary,
        isSummarizing,
        summaryError,
        fetchAuditLog,
        generateSummary,
        clearResults,
    };
}
