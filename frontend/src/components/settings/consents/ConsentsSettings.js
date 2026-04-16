import React, {useEffect, useState} from "react";
import axios from "axios";
import {injectIntl} from "react-intl";
import {Button, Modal} from "react-bootstrap";
import Loading from "../../Loading";
import {getDateAsUTCFormatted} from "../../../utils/date-utils";

const STATUS_MAP = {
    pending: "settings.consents.status.pending",
    authorised: "settings.consents.status.authorised",
    deactivated: "settings.consents.status.deactivated",
    cancelled: "settings.consents.status.cancelled",
};

const isActive = (status) => status === "authorised" || status === "pending";
const isPending = (status) => status === "pending";

const ConsentsSettings = ({billerId, biller, intl}) => {
    const [consents, setConsents] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [agentMyBillsEmail, setAgentMyBillsEmail] = useState("");
    const [noticeId, setNoticeId] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [resendErrorMessage, setResendErrorMessage] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [editNoticeId, setEditNoticeId] = useState("");
    const [showUnauthoriseModal, setShowUnauthoriseModal] = useState(false);
    const [consentToRemove, setConsentToRemove] = useState(null);
    const [meta, setMeta] = useState({});

    const isBiller = meta.isBiller !== undefined ? meta.isBiller : (biller?.systemId !== "incoming-invoice");
    const allowAgentRegistrationsFromContacts = meta.allowAgentRegistrationsFromContacts !== undefined
        ? meta.allowAgentRegistrationsFromContacts
        : biller?.allowAgentRegistrationsFromContacts;

    useEffect(() => {
        if (billerId) {
            fetchConsents();
        }
    }, [billerId]);

    const fetchConsents = (search = "") => {
        setIsLoading(true);
        axios.get("/data/consents", {params: {billerId, searchTerm: search}, localErrorHandling: true})
            .then(({data}) => {
                setConsents(data.consents || []);
                if (data.meta) setMeta(data.meta);
                setIsLoading(false);
            })
            .catch(() => {
                setResendErrorMessage(intl.formatMessage({id: "settings.consents.getAuthError"}));
                setIsLoading(false);
            });
    };

    const handleSearch = (e) => {
        e.preventDefault();
        setResendErrorMessage("");
        setErrorMessage("");
        fetchConsents(searchTerm);
    };

    const handleRequestConsent = () => {
        setErrorMessage("");
        setResendErrorMessage("");

        if (!agentMyBillsEmail) {
            setErrorMessage(intl.formatMessage({id: "settings.consents.emailRequired"}));
            return;
        }

        axios.post("/data/settings/consent", {
            mybillsagentemail: agentMyBillsEmail,
            noticeId: allowAgentRegistrationsFromContacts ? noticeId : null,
            billerId
        }, {localErrorHandling: true})
            .then(({data: resp}) => {
                if (resp.success) {
                    setAgentMyBillsEmail("");
                    setNoticeId("");
                    fetchConsents(searchTerm);
                } else {
                    const errorKey = resp.error ? `settings.consents.errors.${resp.error}` : "settings.consents.requestFailed";
                    let msg = intl.formatMessage({id: errorKey}, {email: agentMyBillsEmail});
                    setErrorMessage(msg);
                }
            })
            .catch(() => {
                setErrorMessage(intl.formatMessage({id: "settings.consents.requestFailed"}));
            });
    };

    const handleResend = (consent) => {
        setResendErrorMessage("");
        setErrorMessage("");
        axios.post("/data/settings/consent/resend", {id: consent.id, billerId}, {localErrorHandling: true})
            .then(({data: resp}) => {
                if (resp.success) {
                    fetchConsents(searchTerm);
                } else {
                    const errorKey = resp.error ? `settings.consents.resendErrors.${resp.error}` : "settings.consents.resendFailed";
                    setResendErrorMessage(intl.formatMessage({id: errorKey}, {email: consent.uid}));
                }
            })
            .catch(() => {
                setResendErrorMessage(intl.formatMessage({id: "settings.consents.resendFailed"}));
            });
    };

    const handleRemoveModal = (consent) => {
        setConsentToRemove(consent);
        setShowUnauthoriseModal(true);
    };

    const handleRemoveConfirm = () => {
        if (!consentToRemove) return;
        setResendErrorMessage("");
        setErrorMessage("");
        axios.post("/data/settings/consent/unauthorise", {id: consentToRemove.id, billerId}, {localErrorHandling: true})
            .then(({data: resp}) => {
                setShowUnauthoriseModal(false);
                if (resp.success) {
                    fetchConsents(searchTerm);
                } else {
                    setResendErrorMessage(intl.formatMessage({id: "settings.consents.removeAuthError"}));
                }
                setConsentToRemove(null);
            })
            .catch(() => {
                setShowUnauthoriseModal(false);
                setResendErrorMessage(intl.formatMessage({id: "settings.consents.removeAuthError"}));
                setConsentToRemove(null);
            });
    };

    const handleEdit = (consent) => {
        setEditingId(consent.id);
        setEditNoticeId(consent.noticeId || "");
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditNoticeId("");
    };

    const handleSaveEdit = (consent) => {
        setResendErrorMessage("");
        setErrorMessage("");
        axios.put(`/data/consents/${consent.id}`, {
            consent: {id: consent.id, billerId, noticeId: editNoticeId}
        }, {localErrorHandling: true})
            .then(() => {
                setEditingId(null);
                setEditNoticeId("");
                fetchConsents(searchTerm);
            })
            .catch(() => {
                setResendErrorMessage(intl.formatMessage({id: "settings.consents.authUpdateError"}));
                setEditingId(null);
                setEditNoticeId("");
            });
    };

    if (isLoading) {
        return <Loading/>;
    }

    return (
        <div className="row">
            {isBiller && (
                <div>
                    <div className="panel panel-default">
                        <div className="panel-heading">
                            <h4 className="panel-title">
                                {intl.formatMessage({id: "settings.consents.billerHeading"})}
                            </h4>
                        </div>
                        <div className="panel-body">
                            <div className="alert alert-info">
                                {intl.formatMessage({id: "settings.consents.billerText"})}
                            </div>
                            <form className="form-login form" id="consent-form">
                                {errorMessage && (
                                    <div className="alert alert-danger">
                                        {errorMessage}
                                    </div>
                                )}

                                <div className="form-group col-md-12">
                                    <label htmlFor="agentMyBillsEmail" className="control-label col-md-2">
                                        {intl.formatMessage({id: "settings.consents.billerAgentEmail"})}
                                    </label>
                                    <div className="col-md-10">
                                        <input
                                            className="form-control"
                                            value={agentMyBillsEmail}
                                            onChange={(e) => setAgentMyBillsEmail(e.target.value)}
                                            id="agentMyBillsEmail"
                                        />
                                    </div>
                                </div>

                                {allowAgentRegistrationsFromContacts && (
                                    <div className="form-group col-md-12">
                                        <label htmlFor="noticeId" className="control-label col-md-2">
                                            {intl.formatMessage({id: "settings.consents.noticeIdLabel"})}
                                        </label>
                                        <div className="col-md-10">
                                            <input
                                                className="form-control"
                                                value={noticeId}
                                                onChange={(e) => setNoticeId(e.target.value)}
                                                id="noticeId"
                                            />
                                        </div>
                                    </div>
                                )}

                                <div className="col-xs-12 center-items">
                                    <Button bsStyle="primary" type="button" onClick={handleRequestConsent}>
                                        <span className="glyphicon glyphicon-send"></span>
                                        &nbsp;&nbsp;{intl.formatMessage({id: "settings.consents.requestButton"})}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            <div>
                <div className="panel panel-default">
                    <div className="panel-heading">
                        <h4 className="panel-title">
                            {intl.formatMessage({id: "settings.consents.heading"})}
                        </h4>
                    </div>
                    <div className="panel-body">
                        <div className="col-md-12">
                            {resendErrorMessage && (
                                <div className="alert alert-danger">
                                    {resendErrorMessage}
                                </div>
                            )}
                            <form className="form-horizontal" role="form" onSubmit={handleSearch}>
                                <div className="form-group">
                                    <div className="input-group padding-left-right">
                                        <input
                                            className="form-control"
                                            placeholder={intl.formatMessage({id: "settings.consents.searchPlaceholder"})}
                                            id="searchTerm"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                        />
                                        <span className="input-group-btn">
                                            <button
                                                title="Search"
                                                id="mailersearch"
                                                type="submit"
                                                className="btn btn-default"
                                            >
                                                <span className="glyphicon glyphicon-search"></span>
                                            </button>
                                        </span>
                                    </div>
                                </div>
                                <div className="row">
                                    <div className="col-md-12">
                                        <table className="table table-striped">
                                            <thead>
                                                <tr>
                                                    <th>{intl.formatMessage({id: "settings.consents.emailLabel"})}</th>
                                                    <th>{intl.formatMessage({id: "settings.consents.statusLabel"})}</th>
                                                    <th>
                                                        {isBiller
                                                            ? intl.formatMessage({id: "settings.consents.agentLabel"})
                                                            : intl.formatMessage({id: "settings.consents.billerLabel"})
                                                        }
                                                    </th>
                                                    {allowAgentRegistrationsFromContacts && (
                                                        <th>{intl.formatMessage({id: "settings.consents.noticeIdLabel"})}</th>
                                                    )}
                                                    <th>{intl.formatMessage({id: "settings.consents.authorisedOnLabel"})}</th>
                                                    <th>{intl.formatMessage({id: "settings.consents.unAuthorisedOnLabel"})}</th>
                                                    <th>{intl.formatMessage({id: "settings.consents.actions"})}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {consents.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={allowAgentRegistrationsFromContacts ? "7" : "6"}>
                                                            {intl.formatMessage({id: "settings.consents.noConsentsFound"})}
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    consents.map(consent => (
                                                        <tr key={consent.id}>
                                                            <td className="consentcells">{consent.uid}</td>
                                                            <td className="consentcells">
                                                                {STATUS_MAP[consent.status]
                                                                    ? intl.formatMessage({id: STATUS_MAP[consent.status]})
                                                                    : consent.status}
                                                            </td>
                                                            <td className="consentcells">{consent.tagName}</td>
                                                            {allowAgentRegistrationsFromContacts && (
                                                                <td className="consentcells">
                                                                    {editingId === consent.id ? (
                                                                        <input
                                                                            className="form-control"
                                                                            value={editNoticeId}
                                                                            onChange={(e) => setEditNoticeId(e.target.value)}
                                                                            id="consentNoticeId"
                                                                        />
                                                                    ) : (
                                                                        consent.noticeId
                                                                    )}
                                                                </td>
                                                            )}
                                                            <td className="consentcells">
                                                                {consent.authorisedOn ? getDateAsUTCFormatted(consent.authorisedOn) : "-"}
                                                            </td>
                                                            <td className="consentcells">
                                                                {consent.unauthorisedOn ? getDateAsUTCFormatted(consent.unauthorisedOn) : "-"}
                                                            </td>
                                                            <td className="consentcells">
                                                                <div style={{display: "inline-table"}}>
                                                                    <div className="actions-row">
                                                                        <div className="actions btn-group col-xs-12">
                                                                            {editingId !== consent.id && isActive(consent.status) && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="btn btn-danger"
                                                                                    title={intl.formatMessage({id: "settings.consents.removeTitle"})}
                                                                                    onClick={() => handleRemoveModal(consent)}
                                                                                >
                                                                                    <span className="glyphicon glyphicon-remove"></span>
                                                                                </button>
                                                                            )}
                                                                            {isBiller && isPending(consent.status) && editingId !== consent.id && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="btn btn-default"
                                                                                    title={intl.formatMessage({id: "settings.consents.resendTitle"})}
                                                                                    onClick={() => handleResend(consent)}
                                                                                >
                                                                                    <span className="glyphicon glyphicon-repeat"></span>
                                                                                </button>
                                                                            )}
                                                                            {isBiller && isActive(consent.status) && allowAgentRegistrationsFromContacts && (
                                                                                editingId === consent.id ? (
                                                                                    <>
                                                                                        <button
                                                                                            type="button"
                                                                                            className="btn btn-success"
                                                                                            title="Save"
                                                                                            onClick={() => handleSaveEdit(consent)}
                                                                                        >
                                                                                            <span className="glyphicon glyphicon-ok"></span>
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            className="btn btn-danger"
                                                                                            title="Cancel"
                                                                                            onClick={handleCancelEdit}
                                                                                        >
                                                                                            <span className="glyphicon glyphicon-ban-circle"></span>
                                                                                        </button>
                                                                                    </>
                                                                                ) : (
                                                                                    <button
                                                                                        type="button"
                                                                                        className="btn btn-default"
                                                                                        title={intl.formatMessage({id: "settings.consents.editTitle"})}
                                                                                        onClick={() => handleEdit(consent)}
                                                                                    >
                                                                                        <span className="glyphicon glyphicon-pencil"></span>
                                                                                    </button>
                                                                                )
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <Modal show={showUnauthoriseModal} onHide={() => setShowUnauthoriseModal(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>{intl.formatMessage({id: "settings.consents.unauthoriseModalHeading"})}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <span dangerouslySetInnerHTML={{
                        __html: intl.formatMessage(
                            {id: "settings.consents.unauthoriseModalText"},
                            {email: consentToRemove?.uid || ""}
                        )
                    }}/>
                </Modal.Body>
                <Modal.Footer>
                    <Button onClick={() => setShowUnauthoriseModal(false)}>
                        {intl.formatMessage({id: "settings.consents.cancel"})}
                    </Button>
                    <Button bsStyle="danger" onClick={handleRemoveConfirm}>
                        {intl.formatMessage({id: "settings.consents.ok"})}
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default injectIntl(ConsentsSettings);
