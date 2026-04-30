/**
 * DidtPage.tsx
 *
 * "DIDT?" (Did I Do That?) — Audit Trail Viewer with AI Summary.
 * Queries System, Document, and Object audit trails for the logged-in user,
 * displays results in a scrollable table, and offers Gemini-powered summarization.
 */

import { useState } from 'react';
import {
    Box,
    Button,
    Center,
    Flex,
    FlexProps,
    Heading,
    Spinner,
    Stack,
    StackProps,
    Text,
    Table,
    Badge,
    IconButton,
} from '@chakra-ui/react';
import { PiSparkle, PiMagnifyingGlass, PiTrash } from 'react-icons/pi';
import { getVaultName } from '../services/SharedServices';
import useDidtAudit from '../hooks/didt/useDidtAudit';
import ApiErrorMessageCard from '../components/shared/ApiErrorMessageCard';

export default function DidtPage() {
    const today = new Date();
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const formatDate = (d: Date) => d.toISOString().split('T')[0];

    const [startDate, setStartDate] = useState<string>(formatDate(weekAgo));
    const [endDate, setEndDate] = useState<string>(formatDate(today));

    const {
        auditRecords,
        isLoading,
        error,
        summary,
        isSummarizing,
        summaryError,
        fetchAuditLog,
        generateSummary,
        clearResults,
    } = useDidtAudit();

    const vaultName = getVaultName();

    const handleFetch = () => {
        if (startDate && endDate) {
            fetchAuditLog(startDate, endDate);
        }
    };

    const getBadgeColor = (source: string) => {
        switch (source) {
            case 'System':
                return 'purple';
            case 'Document':
                return 'blue';
            case 'Object':
                return 'teal';
            default:
                return 'gray';
        }
    };

    const formatTimestamp = (ts: string) => {
        if (!ts) return '';
        try {
            const d = new Date(ts);
            return d.toLocaleString(undefined, {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
            });
        } catch {
            return ts;
        }
    };

    return (
        <Flex {...PageFlexStyle}>
            <Stack {...PageStackStyle}>
                {/* Header */}
                <Heading size='xl' color='veeva_orange_color_mode'>
                    DIDT?
                </Heading>
                <Text color='gray.500' fontSize='sm' marginTop='-4px'>
                    Did I Do That? — Audit Trail Viewer
                    {vaultName && ` • ${vaultName}`}
                </Text>

                {/* Date Range + Actions */}
                <Flex gap={3} alignItems='flex-end' flexWrap='wrap'>
                    <Box>
                        <Text fontSize='xs' fontWeight='semibold' color='gray.500' mb={1} textTransform='uppercase'>
                            Start Date
                        </Text>
                        <input
                            type='date'
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            style={DateInputStyle}
                        />
                    </Box>
                    <Box>
                        <Text fontSize='xs' fontWeight='semibold' color='gray.500' mb={1} textTransform='uppercase'>
                            End Date
                        </Text>
                        <input
                            type='date'
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            style={DateInputStyle}
                        />
                    </Box>
                    <Button
                        onClick={handleFetch}
                        loading={isLoading}
                        disabled={!startDate || !endDate || isLoading}
                        colorPalette='orange'
                        size='sm'
                        height='36px'
                    >
                        <PiMagnifyingGlass />
                        Fetch Audit Log
                    </Button>
                    {auditRecords.length > 0 && (
                        <>
                            <Button
                                onClick={generateSummary}
                                loading={isSummarizing}
                                disabled={isSummarizing}
                                colorPalette='purple'
                                variant='outline'
                                size='sm'
                                height='36px'
                            >
                                <PiSparkle />
                                Generate Summary
                            </Button>
                            <IconButton
                                onClick={clearResults}
                                aria-label='Clear results'
                                size='sm'
                                variant='ghost'
                                colorPalette='red'
                                height='36px'
                            >
                                <PiTrash />
                            </IconButton>
                        </>
                    )}
                </Flex>

                {/* Record count */}
                {auditRecords.length > 0 && (
                    <Text fontSize='sm' color='gray.500'>
                        {auditRecords.length.toLocaleString()} audit record{auditRecords.length !== 1 ? 's' : ''} found
                    </Text>
                )}

                {/* Errors */}
                {error && <ApiErrorMessageCard content='Audit Trail' errorMessage={error} />}

                {/* Loading */}
                {isLoading && (
                    <Center paddingY={10}>
                        <Spinner size='xl' color='veeva_orange_color_mode' />
                    </Center>
                )}

                {/* AI Summary */}
                {isSummarizing && (
                    <Box {...SummaryCardStyle} borderColor='purple.300'>
                        <Flex alignItems='center' gap={2} mb={2}>
                            <Spinner size='sm' color='purple.500' />
                            <Text fontSize='sm' fontWeight='semibold' color='purple.600'>
                                Generating AI Summary...
                            </Text>
                        </Flex>
                    </Box>
                )}

                {summaryError && <ApiErrorMessageCard content='AI Summary' errorMessage={summaryError} />}

                {summary && (
                    <Box {...SummaryCardStyle} borderColor='purple.400'>
                        <Flex alignItems='center' gap={2} mb={3}>
                            <PiSparkle color='#805AD5' size={18} />
                            <Text fontSize='sm' fontWeight='bold' color='purple.600' textTransform='uppercase'>
                                AI-Generated Work Summary
                            </Text>
                        </Flex>
                        <Box fontSize='sm' color='gray.700' whiteSpace='pre-wrap' lineHeight='1.7'>
                            {summary}
                        </Box>
                    </Box>
                )}

                {/* Audit Table */}
                {!isLoading && auditRecords.length > 0 && (
                    <Box
                        borderRadius='lg'
                        overflow='auto'
                        maxHeight='60vh'
                        boxShadow='md'
                        bg='white'
                        border='1px solid'
                        borderColor='gray.200'
                    >
                        <Table.Root size='sm' stickyHeader>
                            <Table.Header>
                                <Table.Row bg='gray.50'>
                                    <Table.ColumnHeader {...ThStyle} minWidth='80px'>
                                        Source
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='160px'>
                                        Timestamp
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='110px'>
                                        Action Type
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='140px'>
                                        Action
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='180px'>
                                        Item
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='120px'>
                                        Field
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='140px'>
                                        Old Value
                                    </Table.ColumnHeader>
                                    <Table.ColumnHeader {...ThStyle} minWidth='140px'>
                                        New Value
                                    </Table.ColumnHeader>
                                </Table.Row>
                            </Table.Header>
                            <Table.Body>
                                {auditRecords.map((record, idx) => (
                                    <Table.Row key={`${record.audit_source}-${record.id}-${idx}`} _hover={{ bg: 'gray.50' }}>
                                        <Table.Cell>
                                            <Badge colorPalette={getBadgeColor(record.audit_source)} size='sm'>
                                                {record.audit_source}
                                            </Badge>
                                        </Table.Cell>
                                        <Table.Cell fontSize='xs' fontFamily='mono'>
                                            {formatTimestamp(record.timestamp)}
                                        </Table.Cell>
                                        <Table.Cell fontSize='xs'>{record.action_type}</Table.Cell>
                                        <Table.Cell fontSize='xs'>{record.action}</Table.Cell>
                                        <Table.Cell fontSize='xs' maxWidth='250px' truncate>
                                            {record.item}
                                        </Table.Cell>
                                        <Table.Cell fontSize='xs'>{record.field_name}</Table.Cell>
                                        <Table.Cell fontSize='xs' maxWidth='200px' truncate color='red.500'>
                                            {record.old_value}
                                        </Table.Cell>
                                        <Table.Cell fontSize='xs' maxWidth='200px' truncate color='green.600'>
                                            {record.new_value}
                                        </Table.Cell>
                                    </Table.Row>
                                ))}
                            </Table.Body>
                        </Table.Root>
                    </Box>
                )}
            </Stack>
        </Flex>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const DateInputStyle: React.CSSProperties = {
    padding: '6px 10px',
    borderRadius: '6px',
    border: '1px solid #CBD5E0',
    fontSize: '14px',
    outline: 'none',
    height: '36px',
};

const PageFlexStyle: FlexProps = {
    minHeight: '100vh',
    align: 'flex-start',
    justify: 'center',
    backgroundColor: 'veeva_light_gray_color_mode',
    boxShadow: 'inset -5px 0 8px -8px rgba(0,0,0,0.3), inset 5px 0 8px -8px rgba(0,0,0,0.3)',
};

const PageStackStyle: StackProps = {
    gap: 4,
    marginX: 'auto',
    maxWidth: '95%',
    paddingY: 10,
    paddingX: 6,
    width: '100%',
};

const SummaryCardStyle = {
    bg: 'white',
    borderRadius: 'lg',
    padding: 5,
    boxShadow: 'md',
    borderTop: '3px solid',
};

const ThStyle = {
    fontSize: 'xs',
    textTransform: 'uppercase' as const,
    color: 'gray.600',
    fontWeight: 'semibold',
    bg: 'gray.50',
    position: 'sticky' as const,
    top: 0,
    zIndex: 1,
};
